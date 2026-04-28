const MONTH_MAP = {
  JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
  JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
};

// MF Central uses formats like "18-DEC-2025" or "27-Apr-2026"
function parseMfCentralDate(value) {
  if (!value || typeof value !== 'string') return null;
  const cleaned = value.trim();
  const match = cleaned.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!match) {
    const fallback = new Date(cleaned);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const [, day, mon, year] = match;
  const month = MONTH_MAP[mon.toUpperCase()];
  if (month === undefined) return null;
  return new Date(Date.UTC(Number(year), month, Number(day)));
}

function fromEpochMillis(ms) {
  if (ms === null || ms === undefined) return null;
  const num = Number(ms);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Date(num);
}

function fromIsoString(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIso(date) {
  return date instanceof Date && !Number.isNaN(date.getTime())
    ? date.toISOString()
    : null;
}

// Normalise to a YYYY-MM-DD bucket — used as part of the dedup key so that
// transactions reported on the same calendar day from two sources can match
// even if one carries a timestamp and the other a date-only value.
function toDayBucket(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

module.exports = {
  parseMfCentralDate,
  fromEpochMillis,
  fromIsoString,
  toIso,
  toDayBucket,
};
