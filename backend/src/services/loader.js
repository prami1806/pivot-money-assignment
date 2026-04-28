const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', '..', 'data');

const FILES = {
  orders: 'order.json',
  mfCentral: 'mf_cental.json',
  accountAggregator: 'finarkein_account_aggregator_transactions.json',
};

function readJson(filename) {
  const filepath = path.join(DATA_DIR, filename);
  const raw = fs.readFileSync(filepath, 'utf8');
  return JSON.parse(raw);
}

let cache = null;

function loadAll({ refresh = false } = {}) {
  if (cache && !refresh) return cache;
  cache = {
    orders: readJson(FILES.orders),
    mfCentral: readJson(FILES.mfCentral),
    accountAggregator: readJson(FILES.accountAggregator),
    loadedAt: new Date().toISOString(),
    dataDir: DATA_DIR,
  };
  return cache;
}

module.exports = { loadAll, DATA_DIR };
