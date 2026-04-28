import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import SummaryCards from './components/SummaryCards.jsx';
import AssetAllocation from './components/AssetAllocation.jsx';
import IssuerConcentration from './components/IssuerConcentration.jsx';
import Holdings from './components/Holdings.jsx';
import Transactions from './components/Transactions.jsx';
import DedupeEvidence from './components/DedupeEvidence.jsx';
import Orders from './components/Orders.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'holdings', label: 'Holdings' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'orders', label: 'Orders' },
  { id: 'integrity', label: 'Data Integrity' },
];

export default function App() {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState(null);
  const [portfolio, setPortfolio] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    let cancelled = false;
    api
      .listUsers()
      .then((list) => {
        if (cancelled) return;
        setUsers(list);
        if (list.length > 0) setUserId(list[0].userId);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getPortfolio(userId)
      .then((data) => !cancelled && setPortfolio(data))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <div className="app">
      <div className="app-header">
        <div>
          <h1>Pivot Money — Unified Portfolio</h1>
          <p>
            Aggregating Order Service, MF Central and Account Aggregator (Finarkein) data with
            cross-source deduplication.
          </p>
        </div>
        <div>
          <label className="muted" style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
            Investor
          </label>
          <select
            className="user-select"
            value={userId || ''}
            onChange={(e) => setUserId(e.target.value)}
          >
            {users.map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.name ? `${u.name} (${u.userId})` : u.userId}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="muted" style={{ fontSize: 12, marginTop: 8, padding: '6px 0', borderTop: '1px solid var(--border)' }}>
        Note: the bundled sample dataset contains 7 investors with identical portfolio data.
        Switching investors exercises the same deduplication pipeline on fresh inputs — figures will be the same across all users by design.
      </div>

      {error && (
        <div className="card" style={{ borderColor: 'var(--red)', color: 'var(--red)' }}>
          Error: {error}
        </div>
      )}

      {loading && !portfolio && <div className="card empty">Loading portfolio…</div>}

      {portfolio && (
        <>
          {portfolio.name && (
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 22, fontWeight: 700 }}>{portfolio.name}</span>
              {portfolio.email && (
                <span className="muted" style={{ marginLeft: 10, fontSize: 13 }}>{portfolio.email}</span>
              )}
            </div>
          )}
          <SummaryCards
            summary={portfolio.summary}
            transactionStats={portfolio.transactionStats}
          />

          <div className="tabs section">
            {TABS.map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? 'active' : ''}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="grid cols-2">
              <AssetAllocation
                allocation={portfolio.summary.allocationByClass}
                netWorth={portfolio.summary.netWorth}
              />
              <IssuerConcentration issuers={portfolio.concentrationByIssuer} />
            </div>
          )}

          {tab === 'holdings' && (
            <Holdings holdings={portfolio.holdings} deposits={portfolio.deposits} />
          )}

          {tab === 'transactions' && <Transactions transactions={portfolio.transactions} />}

          {tab === 'orders' && (
            <Orders orders={portfolio.orders} summary={portfolio.ordersSummary} />
          )}

          {tab === 'integrity' && (
            <DedupeEvidence
              evidence={portfolio.dedupeEvidence}
              sourceCounts={portfolio.sourceCounts}
            />
          )}

          <div className="muted" style={{ marginTop: 18, fontSize: 12, textAlign: 'right' }}>
            Generated {new Date(portfolio.generatedAt).toLocaleString('en-IN')} • Sources: AA users{' '}
            {portfolio.sourceCounts.rawCounts.aaUsers} • MF Central users{' '}
            {portfolio.sourceCounts.rawCounts.mfcUsers} • Orders{' '}
            {portfolio.sourceCounts.rawCounts.orders}
          </div>
        </>
      )}
    </div>
  );
}
