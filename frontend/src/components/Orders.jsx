import React, { useMemo, useState } from 'react';
import { formatINR, formatDate } from '../api.js';

export default function Orders({ orders, summary }) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(
    () => (statusFilter === 'ALL' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter],
  );

  return (
    <div className="card">
      <h2>
        Order Service Activity
        <span className="card-subtitle">
          {summary.total} orders • not part of net worth (different ISINs from holdings, status reflects in-flight purchases)
        </span>
      </h2>

      <div className="grid cols-3" style={{ marginBottom: 14 }}>
        {summary.byStatus.map((s) => (
          <div key={s.status} className="card kpi" style={{ background: 'var(--panel-2)' }}>
            <span className="kpi-label">{s.status}</span>
            <span className="kpi-value">{s.count}</span>
            <span className="kpi-sub">Total {formatINR(s.amount)}</span>
          </div>
        ))}
      </div>

      <div className="tabs" style={{ marginBottom: 6 }}>
        <button
          className={statusFilter === 'ALL' ? 'active' : ''}
          onClick={() => setStatusFilter('ALL')}
        >
          All ({orders.length})
        </button>
        {summary.byStatus.map((s) => (
          <button
            key={s.status}
            className={statusFilter === s.status ? 'active' : ''}
            onClick={() => setStatusFilter(s.status)}
          >
            {s.status} ({s.count})
          </button>
        ))}
      </div>

      <div className="scroll-y">
        <table>
          <thead>
            <tr>
              <th>Placed</th>
              <th>UCC</th>
              <th>Scheme</th>
              <th>ISIN</th>
              <th>Action</th>
              <th>Status</th>
              <th>Mode</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan="8" className="empty">
                  No orders match the filter.
                </td>
              </tr>
            )}
            {filtered.map((o) => (
              <tr key={o.id}>
                <td className="muted">{formatDate(o.placedAt)}</td>
                <td className="muted">{o.ucc}</td>
                <td>{o.instrument}</td>
                <td className="muted">{o.isin}</td>
                <td>
                  <span className={`tag ${o.action === 'BUY' ? 'tag-buy' : 'tag-sell'}`}>
                    {o.action}
                  </span>
                </td>
                <td>
                  <span className={`tag ${o.status === 'matched' ? 'tag-buy' : 'tag-merged'}`}>
                    {o.status}
                  </span>
                </td>
                <td className="muted">{o.paymentMode || '—'}</td>
                <td className="num">{formatINR(o.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
