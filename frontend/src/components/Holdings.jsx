import React from 'react';
import { formatINR, formatNumber, formatDate, SOURCE_LABELS, ASSET_LABELS } from '../api.js';

const sourceClass = (src) => (src === 'ACCOUNT_AGGREGATOR' ? 'tag-aa' : 'tag-mfc');

export default function Holdings({ holdings, deposits }) {
  const totalRow = holdings.reduce(
    (acc, h) => {
      acc.value += Number(h.currentValue || 0);
      acc.cost += Number(h.costValue || 0);
      return acc;
    },
    { value: 0, cost: 0 },
  );

  return (
    <div className="card">
      <h2>
        Holdings <span className="card-subtitle">After deduplication — Account Aggregator wins on overlap</span>
      </h2>
      <div className="scroll-y">
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Instrument</th>
              <th>Issuer / AMC</th>
              <th>Identifier</th>
              <th className="num">Units</th>
              <th className="num">Avg Cost</th>
              <th className="num">NAV / LTP</th>
              <th className="num">Cost</th>
              <th className="num">Current</th>
              <th className="num">P&amp;L</th>
              <th className="num">Weight</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 && (
              <tr>
                <td colSpan="12" className="empty">
                  No investable holdings.
                </td>
              </tr>
            )}
            {holdings.map((h) => (
              <tr key={h.id}>
                <td>{ASSET_LABELS[h.assetClass] || h.assetClass}</td>
                <td>{h.instrument || '—'}</td>
                <td className="muted">{h.issuer || '—'}</td>
                <td className="muted">{h.isin || h.folio || h.accountRef || '—'}</td>
                <td className="num">{h.units != null ? formatNumber(h.units, 3) : '—'}</td>
                <td className="num">
                  {h.averagePrice ? formatNumber(h.averagePrice, 2) : '—'}
                </td>
                <td className="num">{h.nav ? formatNumber(h.nav, 4) : '—'}</td>
                <td className="num">{h.costValue ? formatINR(h.costValue) : '—'}</td>
                <td className="num">{formatINR(h.currentValue)}</td>
                <td className={`num ${h.pnl == null ? '' : h.pnl >= 0 ? 'positive' : 'negative'}`}>
                  {h.pnl != null ? formatINR(h.pnl) : '—'}
                  {h.pnlPercent != null && (
                    <div className={`kpi-sub ${h.pnl >= 0 ? 'positive' : 'negative'}`}>
                      {h.pnl >= 0 ? '+' : ''}
                      {h.pnlPercent}%
                    </div>
                  )}
                </td>
                <td className="num">{h.weight}%</td>
                <td>
                  <span className={`tag ${sourceClass(h.source)}`}>
                    {SOURCE_LABELS[h.source]}
                  </span>
                  {h.mergedFrom && h.mergedFrom.length > 0 && (
                    <div style={{ marginTop: 4 }}>
                      <span className="tag tag-merged" title={`Merged from: ${h.mergedFrom.join(', ')}`}>
                        merged ×{h.mergedFrom.length}
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          {holdings.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan="7" style={{ textAlign: 'right' }} className="muted">
                  Total invested holdings
                </td>
                <td className="num">{formatINR(totalRow.cost)}</td>
                <td className="num">{formatINR(totalRow.value)}</td>
                <td colSpan="3" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {deposits && deposits.length > 0 && (
        <>
          <h2 style={{ marginTop: 18 }}>
            Deposit Accounts
            <span className="card-subtitle">From Account Aggregator (FIP)</span>
          </h2>
          <table>
            <thead>
              <tr>
                <th>Bank</th>
                <th>Account</th>
                <th>Type</th>
                <th>As of</th>
                <th className="num">Balance</th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((d) => (
                <tr key={d.id}>
                  <td>{d.issuer || '—'}</td>
                  <td className="muted">{d.accountRef}</td>
                  <td>{d.instrument}</td>
                  <td className="muted">{formatDate(d.asOf)}</td>
                  <td className="num">{formatINR(d.currentValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
