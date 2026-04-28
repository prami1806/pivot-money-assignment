const { loadAll } = require('./loader');
const { normaliseAll, ASSET_CLASS, SOURCE, ACTION } = require('./normalize');
const { dedupeHoldings, dedupeTransactions } = require('./dedupe');

const sumBy = (items, picker) =>
  items.reduce((acc, item) => acc + Number(picker(item) || 0), 0);

const groupBy = (items, picker) => {
  const out = new Map();
  for (const item of items) {
    const key = picker(item);
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(item);
  }
  return out;
};

const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(Number(value || 0) * factor) / factor;
};

function buildSnapshot() {
  const raw = loadAll();
  const normalised = normaliseAll(raw);

  const allHoldings = [...normalised.aa.holdings, ...normalised.mfc.holdings];
  const allTransactions = [...normalised.aa.transactions, ...normalised.mfc.transactions];

  const holdingsResult = dedupeHoldings(allHoldings);
  const txResult = dedupeTransactions(allTransactions);

  return {
    raw,
    normalised,
    holdings: holdingsResult,
    transactions: txResult,
    orders: normalised.orders,
  };
}

function getNameFromAaUser(u) {
  for (const acc of u.accounts || []) {
    const p = Array.isArray(acc.profile) ? acc.profile[0] : acc.profile;
    if (p && p.name) return p.name.trim();
  }
  return null;
}

function listUsers() {
  const snap = buildSnapshot();
  const userIds = new Set();
  for (const h of snap.holdings.kept) userIds.add(h.userId);
  for (const tx of snap.transactions.kept) userIds.add(tx.userId);

  // Map userId -> email/name from AA (has profile); fall back to MFC for email.
  const meta = new Map();
  for (const u of snap.raw.accountAggregator.users || []) {
    if (u.user && u.user.userId) {
      meta.set(u.user.userId, { ...u.user, name: getNameFromAaUser(u) });
    }
  }
  for (const u of snap.raw.mfCentral.users || []) {
    if (u.user && u.user.userId && !meta.has(u.user.userId)) {
      meta.set(u.user.userId, u.user);
    }
  }

  return [...userIds].sort().map((userId) => {
    const m = meta.get(userId) || {};
    return { userId, name: m.name || null, email: m.email || null };
  });
}

function buildPortfolio(userId) {
  const snap = buildSnapshot();

  const holdingsKept = snap.holdings.kept.filter((h) => h.userId === userId);
  const holdingsShadowed = snap.holdings.shadowed.filter((h) => h.userId === userId);
  const txKept = snap.transactions.kept.filter((t) => t.userId === userId);
  const txShadowed = snap.transactions.shadowed.filter((t) => t.userId === userId);

  // ---- Net worth & breakdown ----
  const byClass = groupBy(holdingsKept, (h) => h.assetClass);
  const breakdown = [ASSET_CLASS.DEPOSIT, ASSET_CLASS.EQUITY, ASSET_CLASS.MUTUAL_FUND].map(
    (assetClass) => {
      const items = byClass.get(assetClass) || [];
      return {
        assetClass,
        currentValue: round(sumBy(items, (i) => i.currentValue)),
        costValue: round(sumBy(items, (i) => i.costValue)),
        instruments: items.length,
      };
    },
  );
  const netWorth = round(sumBy(breakdown, (b) => b.currentValue));
  const totalCost = round(sumBy(breakdown, (b) => b.costValue));
  const unrealisedPnl = round(netWorth - totalCost);

  // ---- Allocation (% by asset class) ----
  const allocationByClass = breakdown.map((b) => ({
    assetClass: b.assetClass,
    currentValue: b.currentValue,
    instruments: b.instruments,
    weight: netWorth > 0 ? round((b.currentValue / netWorth) * 100, 2) : 0,
  }));

  // ---- Top holdings (excluding deposit, where each instrument is just a bank account) ----
  const investableHoldings = holdingsKept
    .filter((h) => h.assetClass !== ASSET_CLASS.DEPOSIT)
    .map((h) => ({
      ...h,
      weight:
        netWorth > 0 ? round((Number(h.currentValue || 0) / netWorth) * 100, 2) : 0,
      pnl: (h.costValue !== null && Number(h.costValue) > 0)
        ? round(Number(h.currentValue || 0) - Number(h.costValue))
        : null,
      pnlPercent: (h.costValue !== null && Number(h.costValue) > 0)
        ? round(((h.currentValue - h.costValue) / h.costValue) * 100, 2)
        : null,
    }))
    .sort((a, b) => Number(b.currentValue || 0) - Number(a.currentValue || 0));

  // ---- Issuer concentration ----
  const issuerMap = groupBy(
    investableHoldings.filter((h) => h.issuer),
    (h) => h.issuer,
  );
  const concentrationByIssuer = [...issuerMap.entries()]
    .map(([issuer, items]) => ({
      issuer,
      currentValue: round(sumBy(items, (i) => i.currentValue)),
      weight: netWorth > 0
        ? round((sumBy(items, (i) => i.currentValue) / netWorth) * 100, 2)
        : 0,
      instruments: items.length,
    }))
    .sort((a, b) => b.currentValue - a.currentValue);

  // ---- Transaction stats ----
  const buys = txKept.filter((t) => t.action === ACTION.BUY);
  const sells = txKept.filter((t) => t.action === ACTION.SELL);
  const txByClass = [ASSET_CLASS.DEPOSIT, ASSET_CLASS.EQUITY, ASSET_CLASS.MUTUAL_FUND].map(
    (assetClass) => {
      const items = txKept.filter((t) => t.assetClass === assetClass);
      return {
        assetClass,
        count: items.length,
        buyAmount: round(sumBy(items.filter((t) => t.action === ACTION.BUY), (t) => t.amount)),
        sellAmount: round(sumBy(items.filter((t) => t.action === ACTION.SELL), (t) => t.amount)),
      };
    },
  );

  const totalInflow = round(
    sumBy(buys.filter((t) => t.assetClass !== ASSET_CLASS.DEPOSIT), (t) => t.amount),
  );
  const totalOutflow = round(
    sumBy(sells.filter((t) => t.assetClass !== ASSET_CLASS.DEPOSIT), (t) => t.amount),
  );
  const netInvested = round(totalInflow - totalOutflow);

  // ---- Recent transactions sorted desc ----
  const sortedTransactions = [...txKept].sort((a, b) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(b.date) - new Date(a.date);
  });

  // ---- Orders (informational - not part of net worth) ----
  const userMeta = listUsers().find((u) => u.userId === userId) || {};
  const userEmail = userMeta.email;
  const userName = userMeta.name;
  // Orders carry UCC, not userId — we expose them all as a separate stream
  // since the assignment dataset shares orders across investors. The dashboard
  // can filter by UCC if desired.
  const orders = snap.orders;
  const ordersByStatus = [...groupBy(orders, (o) => o.status).entries()].map(
    ([status, items]) => ({
      status,
      count: items.length,
      amount: round(sumBy(items, (i) => i.amount)),
    }),
  );

  // ---- Data integrity / dedup evidence ----
  const dedupeEvidence = {
    holdings: {
      totalIngested: holdingsKept.length + holdingsShadowed.length,
      keptForUser: holdingsKept.length,
      duplicatesRemoved: holdingsShadowed.length,
      mergedRecords: holdingsKept
        .filter((h) => h.mergedFrom && h.mergedFrom.length)
        .map((h) => ({
          assetClass: h.assetClass,
          isin: h.isin,
          folio: h.folio,
          instrument: h.instrument,
          keptSource: h.source,
          shadowedSources: h.mergedFrom,
          currentValue: round(h.currentValue),
        })),
      shadowedRecords: holdingsShadowed.map((h) => ({
        assetClass: h.assetClass,
        isin: h.isin,
        folio: h.folio,
        instrument: h.instrument,
        source: h.source,
        currentValue: round(h.currentValue),
        shadowedBy: h.shadowedBy,
      })),
    },
    transactions: {
      totalIngested: txKept.length + txShadowed.length,
      keptForUser: txKept.length,
      duplicatesRemoved: txShadowed.length,
      mergedRecords: txKept
        .filter((t) => t.mergedFrom && t.mergedFrom.length)
        .map((t) => ({
          isin: t.isin,
          date: t.date,
          amount: round(t.amount),
          action: t.action,
          keptSource: t.source,
          shadowedSources: t.mergedFrom,
        })),
      shadowedRecords: txShadowed.map((t) => ({
        isin: t.isin,
        date: t.date,
        amount: round(t.amount),
        action: t.action,
        source: t.source,
        shadowedBy: t.shadowedBy,
      })),
    },
  };

  // ---- Source counts (for the "Where did this data come from?" panel) ----
  const sourceCounts = {
    holdings: {
      [SOURCE.AA]: holdingsKept.filter((h) => h.source === SOURCE.AA).length,
      [SOURCE.MFC]: holdingsKept.filter((h) => h.source === SOURCE.MFC).length,
    },
    transactions: {
      [SOURCE.AA]: txKept.filter((t) => t.source === SOURCE.AA).length,
      [SOURCE.MFC]: txKept.filter((t) => t.source === SOURCE.MFC).length,
    },
    rawCounts: {
      aaUsers: (snap.raw.accountAggregator.users || []).length,
      mfcUsers: (snap.raw.mfCentral.users || []).length,
      orders: (snap.raw.orders || []).length,
    },
  };

  return {
    userId,
    name: userName || null,
    email: userEmail || null,
    generatedAt: new Date().toISOString(),
    summary: {
      netWorth,
      totalCost,
      unrealisedPnl,
      unrealisedPnlPercent: totalCost > 0 ? round(((netWorth - totalCost) / totalCost) * 100, 2) : null,
      breakdown,
      allocationByClass,
      totalInflow,
      totalOutflow,
      netInvested,
    },
    holdings: investableHoldings,
    deposits: holdingsKept.filter((h) => h.assetClass === ASSET_CLASS.DEPOSIT),
    transactions: sortedTransactions,
    transactionStats: {
      totalKept: txKept.length,
      totalShadowed: txShadowed.length,
      buyCount: buys.length,
      sellCount: sells.length,
      byAssetClass: txByClass,
    },
    concentrationByIssuer,
    orders,
    ordersSummary: {
      total: orders.length,
      byStatus: ordersByStatus,
    },
    dedupeEvidence,
    sourceCounts,
  };
}

module.exports = {
  buildSnapshot,
  buildPortfolio,
  listUsers,
};
