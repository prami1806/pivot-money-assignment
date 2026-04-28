import React from 'react';
import { formatINR } from '../api.js';

export default function IssuerConcentration({ issuers }) {
  const max = Math.max(...issuers.map((i) => i.weight || 0), 1);
  return (
    <div className="card">
      <h2>
        Issuer Concentration
        <span className="card-subtitle">Where most of your capital is deployed</span>
      </h2>
      {issuers.length === 0 ? (
        <div className="empty">No issuer data.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Issuer / AMC</th>
              <th className="num">Items</th>
              <th className="num">Value</th>
              <th>Weight</th>
            </tr>
          </thead>
          <tbody>
            {issuers.map((i) => (
              <tr key={i.issuer}>
                <td>{i.issuer}</td>
                <td className="num">{i.instruments}</td>
                <td className="num">{formatINR(i.currentValue)}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="bar" style={{ flex: 1, minWidth: 80 }}>
                      <div
                        className="bar-fill"
                        style={{ width: `${(i.weight / max) * 100}%` }}
                      />
                    </div>
                    <span style={{ minWidth: 48, textAlign: 'right' }} className="muted">
                      {i.weight}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
