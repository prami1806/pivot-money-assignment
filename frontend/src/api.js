const API_BASE = import.meta.env.VITE_API_BASE || '/api';

async function getJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Request failed (${res.status}): ${text}`);
  }
  return res.json();
}

export const api = {
  listUsers: () => getJson('/users'),
  getPortfolio: (userId) => getJson(`/portfolio/${encodeURIComponent(userId)}`),
};

export const formatINR = (value) => {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

export const formatNumber = (value, digits = 2) => {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: digits,
  }).format(num);
};

export const formatDate = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  } catch {
    return iso;
  }
};

export const SOURCE_LABELS = {
  ACCOUNT_AGGREGATOR: 'Account Aggregator',
  MF_CENTRAL: 'MF Central',
  ORDER_SERVICE: 'Order Service',
};

export const ASSET_LABELS = {
  DEPOSIT: 'Deposits',
  EQUITY: 'Equities',
  MUTUAL_FUND: 'Mutual Funds',
};
