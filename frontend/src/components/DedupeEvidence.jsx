import React from 'react';
import { formatINR, formatDate, SOURCE_LABELS, ASSET_LABELS } from '../api.js';

const sourceClass = (src) =>
  src === 'ACCOUNT_AGGREGATOR' ? 'tag-aa' : src === 'MF_CENTRAL' ? 'tag-mfc' : 'tag-order';

export default function DedupeEvidence({ evidence, sourceCounts }) {
  const { holdings, transactions } = evidence;

  return (
    <div className="card">
      <h2>
        Data Integrity & Deduplication Evidence
        <span className="card-subtitle">Proof that overlaps were merged correctly</span>
      </h2>

      <div className="callout">
        <strong>Tie-break rule:</strong> when a holding or transaction is reported by both
        Account Aggregator and MF Central, the AA copy is kept and the MF Central copy is
        marked as shadowed. The shadowed records are still listed below for auditability.
      </div>

      <div className="grid cols-3" style={{ marginBottom: 18 }}>
        <div className="card kpi" style={{ background: 'var(--panel-2)' }}>
          <span className="kpi-label">Holdings</span>
          <span className="kpi-value">{holdings.keptForUser}</span>
          <span className="kpi-sub">
            {holdings.duplicatesRemoved} duplicate(s) removed of {holdings.totalIngested} ingested
          </span>
        </div>
        <div className="card kpi" style={{ background: 'var(--panel-2)' }}>
          <span className="kpi-label">Transactions</span>
          <span className="kpi-value">{transactions.keptForUser}</span>
          <span className="kpi-sub">
            {transactions.duplicatesRemoved} duplicate(s) removed of {transactions.totalIngested} ingested
          </span>
        </div>
        <div className="card kpi" style={{ background: 'var(--panel-2)' }}>
          <span className="kpi-label">Source mix (kept)</span>
          <span className="kpi-value" style={{ fontSize: 16 }}>
            AA: {sourceCounts.holdings.ACCOUNT_AGGREGATOR + sourceCounts.transactions.ACCOUNT_AGGREGATOR} • MFC:{' '}
            {sourceCounts.holdings.MF_CENTRAL + sourceCounts.transactions.MF_CENTRAL}
          </span>
          <span className="kpi-sub">
            Holdings A/M = {sourceCounts.holdings.ACCOUNT_AGGREGATOR}/{sourceCounts.holdings.MF_CENTRAL} • Txns A/M ={' '}
            {sourceCounts.transactions.ACCOUNT_AGGREGATOR}/{sourceCounts.transactions.MF_CENTRAL}
          </span>
        </div>
      </div>

      <h2>Merged holdings ({holdings.mergedRecords.length})</h2>
      {holdings.mergedRecords.length === 0 ? (
        <div className="empty">No holding overlaps detected for this user.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Instrument</th>
              <th>ISIN</th>
              <th>Folio</th>
              <th className="num">Current Value (kept)</th>
              <th>Kept From</th>
              <th>Shadowed</th>
            </tr>
          </thead>
          <tbody>
            {holdings.mergedRecords.map((m, idx) => (
              <tr key={idx}>
                <td>{ASSET_LABELS[m.assetClass]}</td>
                <td>{m.instrument}</td>
                <td className="muted">{m.isin || '—'}</td>
                <td className="muted">{m.folio || '—'}</td>
                <td className="num">{formatINR(m.currentValue)}</td>
                <td>
                  <span className={`tag ${sourceClass(m.keptSource)}`}>{SOURCE_LABELS[m.keptSource]}</span>
                </td>
                <td>
                  {m.shadowedSources.map((s) => (
                    <span key={s} className={`tag ${sourceClass(s)}`} style={{ marginRight: 4 }}>
                      {SOURCE_LABELS[s]}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ marginTop: 18 }}>Shadowed holdings ({holdings.shadowedRecords.length})</h2>
      {holdings.shadowedRecords.length === 0 ? (
        <div className="empty">No shadowed holdings.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Source</th>
              <th>Instrument</th>
              <th>ISIN</th>
              <th>Folio</th>
              <th className="num">Reported value</th>
              <th>Replaced by</th>
            </tr>
          </thead>
          <tbody>
            {holdings.shadowedRecords.map((s, idx) => (
              <tr key={idx}>
                <td>
                  <span className={`tag ${sourceClass(s.source)}`}>{SOURCE_LABELS[s.source]}</span>
                </td>
                <td>{s.instrument}</td>
                <td className="muted">{s.isin || '—'}</td>
                <td className="muted">{s.folio || '—'}</td>
                <td className="num">{formatINR(s.currentValue)}</td>
                <td>
                  <span className={`tag ${sourceClass(s.shadowedBy.source)}`}>
                    {SOURCE_LABELS[s.shadowedBy.source]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ marginTop: 18 }}>Merged transactions ({transactions.mergedRecords.length})</h2>
      {transactions.mergedRecords.length === 0 ? (
        <div className="empty">No transaction overlaps detected for this user.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Date (kept)</th>
              <th>Action</th>
              <th>ISIN</th>
              <th className="num">Amount</th>
              <th>Kept From</th>
              <th>Shadowed</th>
            </tr>
          </thead>
          <tbody>
            {transactions.mergedRecords.map((m, idx) => (
              <tr key={idx}>
                <td className="muted">{formatDate(m.date)}</td>
                <td>
                  <span className={`tag ${m.action === 'BUY' ? 'tag-buy' : 'tag-sell'}`}>{m.action}</span>
                </td>
                <td className="muted">{m.isin}</td>
                <td className="num">{formatINR(m.amount)}</td>
                <td>
                  <span className={`tag ${sourceClass(m.keptSource)}`}>{SOURCE_LABELS[m.keptSource]}</span>
                </td>
                <td>
                  {m.shadowedSources.map((s) => (
                    <span key={s} className={`tag ${sourceClass(s)}`} style={{ marginRight: 4 }}>
                      {SOURCE_LABELS[s]}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
