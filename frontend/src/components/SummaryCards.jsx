import React from 'react';
import { formatINR } from '../api.js';

export default function SummaryCards({ summary, transactionStats }) {
  const pnlClass = summary.unrealisedPnl >= 0 ? 'positive' : 'negative';
  const pnlSign = summary.unrealisedPnl >= 0 ? '+' : '';
  return (
    <div className="grid cols-4">
      <div className="card kpi">
        <span className="kpi-label">Net Worth</span>
        <span className="kpi-value">{formatINR(summary.netWorth)}</span>
        <span className="kpi-sub">
          Across {summary.breakdown.reduce((acc, b) => acc + b.instruments, 0)} positions, deduplicated
        </span>
      </div>
      <div className="card kpi">
        <span className="kpi-label">Cost Basis (Invested)</span>
        <span className="kpi-value">{formatINR(summary.totalCost)}</span>
        <span className="kpi-sub">From MF Central holdings cost</span>
      </div>
      <div className="card kpi">
        <span className="kpi-label">Unrealised P&amp;L</span>
        <span className={`kpi-value ${pnlClass}`}>
          {pnlSign}
          {formatINR(summary.unrealisedPnl)}
        </span>
        <span className={`kpi-sub ${pnlClass}`}>
          {summary.unrealisedPnlPercent !== null
            ? `${pnlSign}${summary.unrealisedPnlPercent}% on cost`
            : '—'}
        </span>
      </div>
      <div className="card kpi">
        <span className="kpi-label">Net Invested (lifetime)</span>
        <span className="kpi-value">{formatINR(summary.netInvested)}</span>
        <span className="kpi-sub">
          Inflow {formatINR(summary.totalInflow)} • Outflow {formatINR(summary.totalOutflow)} •{' '}
          {transactionStats.totalKept} txns
        </span>
      </div>
    </div>
  );
}
