const { SOURCE, ASSET_CLASS } = require('./normalize');

// Tie-break rule (per assignment): when the same record appears in both MF Central
// and the Account Aggregator, the AA copy wins. We still keep the duplicate
// around in `shadowed` so the UI can prove the merge actually happened.

const PREFERENCE = {
  [SOURCE.AA]: 0,
  [SOURCE.MFC]: 1,
  [SOURCE.ORDER]: 2,
};

const preferenceOf = (record) =>
  PREFERENCE[record.source] !== undefined ? PREFERENCE[record.source] : 99;

const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(Number(value || 0) * factor) / factor;
};

// ---------- Holdings ----------

// Same ISIN within a user's portfolio = same underlying instrument. We keep the
// AA copy when it overlaps with MF Central. Equities and Deposits don't overlap
// (Deposits aren't in MF Central, equities aren't in MF Central), so they pass
// through untouched.
function dedupeHoldings(holdings) {
  const buckets = new Map();

  for (const h of holdings) {
    if (h.assetClass === ASSET_CLASS.MUTUAL_FUND && h.isin) {
      const key = `${h.userId}|MF|${h.isin}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(h);
    } else {
      const key = `${h.userId}|${h.assetClass}|${h.id}`;
      buckets.set(key, [h]);
    }
  }

  const kept = [];
  const shadowed = [];

  for (const [key, group] of buckets.entries()) {
    if (group.length === 1) {
      kept.push(group[0]);
      continue;
    }
    const sorted = [...group].sort((a, b) => preferenceOf(a) - preferenceOf(b));
    const winner = sorted[0];
    const losers = sorted.slice(1);
    kept.push({ ...winner, mergedFrom: losers.map((l) => l.source) });
    for (const loser of losers) {
      shadowed.push({
        ...loser,
        shadowedBy: { source: winner.source, id: winner.id },
        dedupeKey: key,
      });
    }
  }

  return { kept, shadowed };
}

// ---------- Transactions ----------

// AA MF and MF Central can both report the same transaction. The trickiest
// part is that AA stamps the *settlement / posted* date while MF Central
// stamps the *transaction* date — they're typically 1 day apart. AA also
// computes amount as units * NAV, whereas MFC reports the exact paid amount
// (incl. stamp duty), so amounts also drift by a few rupees.
// Reliable fingerprint: ISIN + units (3dp) + action. Identical unit counts
// almost never coincide between distinct legitimate transactions, and AA &
// MFC report units consistently. Folio masking in AA prevents using folio.
function dedupeTransactions(transactions) {
  const buckets = new Map();
  const passthrough = [];

  for (const tx of transactions) {
    const units = round(tx.units, 3);
    if (tx.assetClass !== ASSET_CLASS.MUTUAL_FUND || !tx.isin || units <= 0) {
      passthrough.push(tx);
      continue;
    }
    const key = `${tx.userId}|MF|${tx.isin}|${units}|${tx.action}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(tx);
  }

  const kept = [];
  const shadowed = [];

  for (const [key, group] of buckets.entries()) {
    if (group.length === 1) {
      kept.push(group[0]);
      continue;
    }
    const sorted = [...group].sort((a, b) => preferenceOf(a) - preferenceOf(b));
    const winner = sorted[0];
    const losers = sorted.slice(1);
    kept.push({ ...winner, mergedFrom: losers.map((l) => l.source) });
    for (const loser of losers) {
      shadowed.push({
        ...loser,
        shadowedBy: { source: winner.source, id: winner.id },
        dedupeKey: key,
      });
    }
  }

  return {
    kept: [...kept, ...passthrough],
    shadowed,
  };
}

module.exports = {
  dedupeHoldings,
  dedupeTransactions,
};
