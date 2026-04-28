const {
  parseMfCentralDate,
  fromEpochMillis,
  fromIsoString,
  toIso,
} = require('../utils/dates');

const ASSET_CLASS = {
  DEPOSIT: 'DEPOSIT',
  EQUITY: 'EQUITY',
  MUTUAL_FUND: 'MUTUAL_FUND',
};

const SOURCE = {
  AA: 'ACCOUNT_AGGREGATOR',
  MFC: 'MF_CENTRAL',
  ORDER: 'ORDER_SERVICE',
};

const ACTION = {
  BUY: 'BUY',
  SELL: 'SELL',
};

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

// ---------- Account Aggregator ----------

// `summary` shape varies by account type. Deposits are a single object;
// equities and mutual funds are an array (one record per ISIN held in that
// demat account). This helper resolves both shapes consistently.
function getAccountType(account) {
  const s = account.summary;
  if (Array.isArray(s)) {
    return s.length ? s[0].account_type : null;
  }
  return s ? s.account_type : null;
}

function getAccountSummaries(account) {
  const s = account.summary;
  if (Array.isArray(s)) return s;
  if (s) return [s];
  return [];
}

function normaliseAaDepositTxn(tx, accountSummary, userMeta) {
  const date = fromEpochMillis(tx.transactionTimestamp) ||
    fromEpochMillis(tx.valueDate);
  const action = tx.type === 'DEBIT' ? ACTION.BUY : ACTION.SELL;
  return {
    id: `AA_DEP_${tx.txnId}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.DEPOSIT,
    userId: userMeta.userId,
    date: toIso(date),
    action,
    rawAction: tx.type,
    amount: toNumber(tx.amount),
    units: null,
    price: null,
    isin: null,
    symbol: null,
    instrument: accountSummary.fipName || 'Bank Deposit',
    folio: null,
    accountRef: accountSummary.maskedAccNumber,
    narration: tx.narration,
    mode: tx.mode,
    raw: tx,
  };
}

function normaliseAaEquityTxn(tx, userMeta) {
  const date = fromEpochMillis(tx.transactionDateTime);
  const action = tx.type === 'BUY' ? ACTION.BUY : ACTION.SELL;
  const units = toNumber(tx.units);
  const price = toNumber(tx.rate);
  return {
    id: `AA_EQ_${tx.txnId}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.EQUITY,
    userId: userMeta.userId,
    date: toIso(date),
    action,
    rawAction: tx.type,
    amount: units * price,
    units,
    price,
    isin: tx.isin,
    symbol: tx.isinDescription,
    instrument: tx.companyName || tx.isinDescription,
    folio: null,
    accountRef: tx.maskedAccNumber,
    narration: tx.narration,
    mode: tx.exchange,
    raw: tx,
  };
}

function normaliseAaMfTxn(tx, userMeta) {
  const date = fromEpochMillis(tx.transactionDate) ||
    fromEpochMillis(tx.navDate);
  const action = tx.type === 'BUY' ? ACTION.BUY : ACTION.SELL;
  const units = toNumber(tx.units);
  const nav = toNumber(tx.nav);
  // AA MF transactions don't always carry an explicit amount; fall back to nav*units
  const amount = toNumber(tx.amount) || units * nav;
  return {
    id: `AA_MF_${tx.txnId}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.MUTUAL_FUND,
    userId: userMeta.userId,
    date: toIso(date),
    action,
    rawAction: tx.type,
    amount,
    units,
    price: nav,
    isin: tx.isin,
    symbol: tx.isinDescription,
    instrument: tx.isinDescription,
    folio: tx.maskedFolioNo || tx.folioNo,
    accountRef: tx.maskedAccNumber,
    narration: tx.narration,
    mode: tx.mode,
    raw: tx,
  };
}

function normaliseAaDepositHolding(s, userMeta) {
  return {
    id: `AA_DEP_HOLD_${s.fnrkAccountId}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.DEPOSIT,
    userId: userMeta.userId,
    isin: null,
    folio: null,
    accountRef: s.maskedAccNumber,
    instrument: `${s.fipName || 'Bank'} ${s.type || ''}`.trim(),
    issuer: s.fipName,
    units: null,
    averagePrice: null,
    nav: null,
    costValue: null,
    currentValue: toNumber(s.currentBalance),
    asOf: toIso(fromEpochMillis(s.balanceDateTime)),
    raw: s,
  };
}

function normaliseAaEquityHolding(s, userMeta) {
  const units = toNumber(s.units);
  const ltp = toNumber(s.lastTradedPrice);
  return {
    id: `AA_EQ_HOLD_${s.fnrkAccountId}_${s.isin}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.EQUITY,
    userId: userMeta.userId,
    isin: s.isin,
    folio: null,
    accountRef: s.maskedAccNumber,
    instrument: s.isinDescription,
    issuer: s.issuerName,
    units,
    averagePrice: null,
    nav: ltp,
    costValue: null,
    currentValue: toNumber(s.currentValue) || units * ltp,
    asOf: null,
    raw: s,
  };
}

function normaliseAaMfHolding(s, userMeta) {
  const units = toNumber(s.closingUnits);
  const nav = toNumber(s.nav);
  return {
    id: `AA_MF_HOLD_${s.fnrkAccountId}_${s.isin}`,
    source: SOURCE.AA,
    assetClass: ASSET_CLASS.MUTUAL_FUND,
    userId: userMeta.userId,
    isin: s.isin,
    folio: s.folioNo || s.maskedFolioNo,
    accountRef: s.maskedAccNumber,
    instrument: s.isinDescription,
    issuer: s.amc,
    units,
    averagePrice: units ? toNumber(s.costValue) / units : null,
    nav,
    costValue: toNumber(s.costValue),
    currentValue: toNumber(s.currentValue) || units * nav,
    asOf: toIso(fromEpochMillis(s.navDate)),
    raw: s,
  };
}

function normaliseAccountAggregator(aaJson) {
  const transactions = [];
  const holdings = [];
  const users = aaJson.users || [];
  for (const u of users) {
    const userMeta = u.user || {};
    for (const account of u.accounts || []) {
      const accountType = getAccountType(account);
      const summaries = getAccountSummaries(account);
      const txList = account.transactions || [];
      if (accountType === 'deposit') {
        for (const s of summaries) holdings.push(normaliseAaDepositHolding(s, userMeta));
        const primary = summaries[0] || {};
        for (const tx of txList) transactions.push(normaliseAaDepositTxn(tx, primary, userMeta));
      } else if (accountType === 'equities') {
        for (const s of summaries) holdings.push(normaliseAaEquityHolding(s, userMeta));
        for (const tx of txList) transactions.push(normaliseAaEquityTxn(tx, userMeta));
      } else if (accountType === 'mutualfunds') {
        for (const s of summaries) holdings.push(normaliseAaMfHolding(s, userMeta));
        for (const tx of txList) {
          const normalised = normaliseAaMfTxn(tx, userMeta);
          // Drop zero-value ghost records that AA emits with no date or units
          if (normalised.units > 0 || normalised.amount > 0) {
            transactions.push(normalised);
          }
        }
      }
    }
  }
  return { transactions, holdings };
}

// ---------- MF Central ----------

function normaliseMfCentralTxn(tx, userMeta) {
  const date = parseMfCentralDate(tx.trxnDate);
  const action = tx.trxnSign === '+' ? ACTION.BUY : ACTION.SELL;
  return {
    id: `MFC_TX_${userMeta.userId}_${tx.folio}_${tx.isin}_${tx.trxnDate}_${tx.trxnAmount}_${tx.trxnSign}`,
    source: SOURCE.MFC,
    assetClass: ASSET_CLASS.MUTUAL_FUND,
    userId: userMeta.userId,
    date: toIso(date),
    action,
    rawAction: tx.trxnSign,
    amount: toNumber(tx.trxnAmount),
    units: toNumber(tx.trxnUnits),
    price: toNumber(tx.purchasePrice),
    isin: tx.isin,
    symbol: tx.scheme,
    instrument: tx.schemeName,
    folio: tx.folio,
    accountRef: null,
    narration: tx.trxnDesc,
    mode: tx.trxnMode,
    raw: tx,
  };
}

function normaliseMfCentralHolding(summary, userMeta) {
  const units = toNumber(summary.closingBalance);
  const nav = toNumber(summary.nav);
  const cost = toNumber(summary.costValue);
  return {
    id: `MFC_HOLD_${userMeta.userId}_${summary.folio}_${summary.isin}`,
    source: SOURCE.MFC,
    assetClass: ASSET_CLASS.MUTUAL_FUND,
    userId: userMeta.userId,
    isin: summary.isin,
    folio: summary.folio,
    accountRef: null,
    instrument: summary.schemeName,
    issuer: summary.amcName,
    units,
    averagePrice: units ? cost / units : null,
    nav,
    costValue: cost,
    currentValue: toNumber(summary.marketValue) || units * nav,
    asOf: toIso(parseMfCentralDate(summary.lastNavDate)),
    raw: summary,
  };
}

function normaliseMfCentral(mfcJson) {
  const transactions = [];
  const holdings = [];
  for (const u of mfcJson.users || []) {
    const userMeta = u.user || {};
    const flowKey = u.flow || 'validateQRCode';
    const flow = u[flowKey] || {};
    for (const d of flow.data || []) {
      for (const tx of d.dtTransaction || []) {
        transactions.push(normaliseMfCentralTxn(tx, userMeta));
      }
      for (const summary of d.dtSummary || []) {
        holdings.push(normaliseMfCentralHolding(summary, userMeta));
      }
    }
  }
  return { transactions, holdings };
}

// ---------- Order service ----------

// Orders represent broker-side order events — they aren't holdings on their
// own, so we surface them as a separate stream the dashboard can show.
function normaliseOrder(order) {
  const action = order.order_action === 'REDEEM' ? ACTION.SELL : ACTION.BUY;
  return {
    id: `ORDER_${order.id}`,
    source: SOURCE.ORDER,
    assetClass: ASSET_CLASS.MUTUAL_FUND,
    ucc: order.investor && order.investor.ucc,
    status: order.status,
    isin: order.order_src_info && order.order_src_info.src_isin,
    instrument: order.src_scheme_name,
    amount: toNumber(order.amount),
    currency: order.cur,
    action,
    rawAction: order.order_action,
    placedAt: toIso(fromIsoString(order.placed_at)),
    fullMatchedAt: toIso(fromIsoString(order.full_matched_at)),
    paymentMode: order.payment_mode,
    member: order.member_name,
    folio: order.folio_num || order.dest_folio || null,
    paymentRef: order.payment_ref_id,
    raw: order,
  };
}

function normaliseOrders(ordersJson) {
  return (Array.isArray(ordersJson) ? ordersJson : []).map(normaliseOrder);
}

// ---------- Public API ----------

function normaliseAll({ orders, mfCentral, accountAggregator }) {
  const aa = normaliseAccountAggregator(accountAggregator);
  const mfc = normaliseMfCentral(mfCentral);
  const orderStream = normaliseOrders(orders);
  return {
    aa,
    mfc,
    orders: orderStream,
  };
}

module.exports = {
  normaliseAll,
  normaliseAccountAggregator,
  normaliseMfCentral,
  normaliseOrders,
  ASSET_CLASS,
  SOURCE,
  ACTION,
};
