import React from 'react';
import { formatINR, ASSET_LABELS } from '../api.js';

const COLOURS = {
  DEPOSIT: '#34d399',
  EQUITY: '#facc15',
  MUTUAL_FUND: '#7aa6ff',
};

const polarToCart = (cx, cy, r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
};

const arcPath = (cx, cy, rOuter, rInner, startAngle, endAngle) => {
  const [x1, y1] = polarToCart(cx, cy, rOuter, endAngle);
  const [x2, y2] = polarToCart(cx, cy, rOuter, startAngle);
  const [x3, y3] = polarToCart(cx, cy, rInner, startAngle);
  const [x4, y4] = polarToCart(cx, cy, rInner, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${x2} ${y2}
          L ${x3} ${y3} A ${rInner} ${rInner} 0 ${largeArc} 1 ${x4} ${y4} Z`;
};

export default function AssetAllocation({ allocation, netWorth }) {
  const total = allocation.reduce((acc, a) => acc + (a.currentValue || 0), 0) || 1;
  let cursor = 0;
  const slices = allocation
    .filter((a) => a.currentValue > 0)
    .map((a) => {
      const angle = (a.currentValue / total) * 360;
      const slice = {
        ...a,
        startAngle: cursor,
        endAngle: cursor + angle,
      };
      cursor += angle;
      return slice;
    });

  return (
    <div className="card">
      <h2>
        Asset Allocation <span className="card-subtitle">By asset class</span>
      </h2>
      <div className="donut-wrap">
        <svg className="donut" width="170" height="170" viewBox="0 0 170 170">
          {slices.length === 0 ? (
            <circle cx="85" cy="85" r="68" fill="none" stroke="#2a3140" strokeWidth="18" />
          ) : (
            slices.map((s) => (
              <path
                key={s.assetClass}
                d={arcPath(85, 85, 78, 58, s.startAngle, s.endAngle)}
                fill={COLOURS[s.assetClass] || '#888'}
              />
            ))
          )}
          <text x="85" y="80" textAnchor="middle" className="donut-center">
            Net Worth
          </text>
          <text
            x="85"
            y="98"
            textAnchor="middle"
            style={{ fill: 'var(--text)', fontSize: 13, fontWeight: 600 }}
          >
            {formatINR(netWorth)}
          </text>
        </svg>
        <div style={{ flex: 1 }}>
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th className="num">Value</th>
                <th className="num">Weight</th>
                <th className="num">Items</th>
              </tr>
            </thead>
            <tbody>
              {allocation.map((a) => (
                <tr key={a.assetClass}>
                  <td>
                    <span
                      className="legend-dot"
                      style={{ background: COLOURS[a.assetClass] || '#888' }}
                    />
                    {ASSET_LABELS[a.assetClass] || a.assetClass}
                  </td>
                  <td className="num">{formatINR(a.currentValue)}</td>
                  <td className="num">{a.weight}%</td>
                  <td className="num">{a.instruments ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
