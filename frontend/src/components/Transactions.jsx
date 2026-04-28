import React, { useMemo, useState } from 'react';
import { formatINR, formatNumber, formatDate, SOURCE_LABELS, ASSET_LABELS } from '../api.js';

const sourceClass = (src) =>
  src === 'ACCOUNT_AGGREGATOR' ? 'tag-aa' : src === 'MF_CENTRAL' ? 'tag-mfc' : 'tag-order';

export default function Transactions({ transactions }) {
  const [classFilter, setClassFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (classFilter !== 'ALL' && t.assetClass !== classFilter) return false;
      if (actionFilter !== 'ALL' && t.action !== actionFilter) return false;
      return true;
    });
  }, [transactions, classFilter, actionFilter]);

  return (
    <div className="card">
      <h2>
        Unified Transaction History
        <span className="card-subtitle">{filtered.length} transactions • duplicates merged</span>
      </h2>

      <div className="tabs" style={{ marginBottom: 6 }}>
        {['ALL', 'MUTUAL_FUND', 'EQUITY', 'DEPOSIT'].map((c) => (
          <button
            key={c}
            className={classFilter === c ? 'active' : ''}
            onClick={() => setClassFilter(c)}
          >
            {c === 'ALL' ? 'All classes' : ASSET_LABELS[c]}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        {['ALL', 'BUY', 'SELL'].map((a) => (
          <button
            key={a}
            className={actionFilter === a ? 'active' : ''}
            onClick={() => setActionFilter(a)}
          >
            {a === 'ALL' ? 'All actions' : a}
          </button>
        ))}
      </div>

      <div className="scroll-y">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Class</th>
              <th>Action</th>
              <th>Instrument</th>
              <th>Identifier</th>
              <th className="num">Units</th>
              <th className="num">Price / NAV</th>
              <th className="num">Amount</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan="9" className="empty">
                  No transactions match the filters.
                </td>
              </tr>
            )}
            {filtered.map((t) => (
              <tr key={t.id}>
                <td className="muted">{formatDate(t.date)}</td>
                <td>{ASSET_LABELS[t.assetClass]}</td>
                <td>
                  <span className={`tag ${t.action === 'BUY' ? 'tag-buy' : 'tag-sell'}`}>
                    {t.action}
                  </span>
                </td>
                <td>{t.instrument || t.narration || '—'}</td>
                <td className="muted">{t.isin || t.folio || t.accountRef || '—'}</td>
                <td className="num">{t.units ? formatNumber(t.units, 3) : '—'}</td>
                <td className="num">{t.price ? formatNumber(t.price, 4) : '—'}</td>
                <td className="num">{formatINR(t.amount)}</td>
                <td>
                  <span className={`tag ${sourceClass(t.source)}`}>{SOURCE_LABELS[t.source]}</span>
                  {t.mergedFrom && t.mergedFrom.length > 0 && (
                    <div style={{ marginTop: 4 }}>
                      <span className="tag tag-merged">merged ×{t.mergedFrom.length}</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
