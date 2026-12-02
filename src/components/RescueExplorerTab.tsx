import React, { useMemo, useState } from 'react';
import { Download, Search, Siren } from 'lucide-react';
import type { OrderRecord } from '../types';
import {
  decodeRiskFlags,
  formatINRFull,
  recommendRescueAction,
} from '../lib/analytics';

interface RescueExplorerTabProps {
  orders: OrderRecord[];
  allOrders: OrderRecord[];
}

export const RescueExplorerTab: React.FC<RescueExplorerTabProps> = ({
  orders,
  allOrders,
}) => {
  const [mode, setMode] = useState<'rescue' | 'explorer'>('rescue');
  const [flagFilter, setFlagFilter] = useState<string>('ANY_FLAG');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 50;

  // Live In-Flight Orders (683 globally or filtered)
  const inFlightAll = useMemo(
    () => allOrders.filter((o) => o.outcome === 'In-Flight'),
    [allOrders]
  );

  const rescueQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return inFlightAll
      .filter((o) => {
        if (flagFilter === 'ANY_FLAG' && o.riskMask === 0) return false;
        if (flagFilter === 'MULTI_FLAG') {
          const cnt = decodeRiskFlags(o).length;
          if (cnt < 2) return false;
        }
        if (flagFilter === 'HOSKOTE_DTDC' && (o.riskMask & 1) === 0) return false;
        if (flagFilter === 'PRIOR_RTO' && (o.riskMask & 2) === 0) return false;
        if (flagFilter === 'ACTIVE_NDR' && (o.riskMask & 4) === 0) return false;
        if (flagFilter === 'COD' && (o.riskMask & 8) === 0) return false;
        if (flagFilter === 'EDD_BREACH' && (o.riskMask & 16) === 0) return false;
        if (q) {
          const hay = `${o.orderId} ${o.pin} ${o.state} ${o.courier} ${o.primarySku} ${o.userMasked} ${o.ndr1}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => decodeRiskFlags(b).length - decodeRiskFlags(a).length || b.payableVal - a.payableVal);
  }, [inFlightAll, flagFilter, searchTerm]);

  const explorerRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const hay = `${o.orderId} ${o.pin} ${o.state} ${o.courier} ${o.primarySku} ${o.userMasked} ${o.ndr1} ${o.source}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, searchTerm]);

  const activeList = mode === 'rescue' ? rescueQueue : explorerRows;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = activeList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportCsv = () => {
    const headers = [
      'Order Number',
      'Order Date',
      'Status',
      'Outcome',
      'Source',
      'Pay Segment',
      'Payable INR',
      'Courier',
      'Pickup City',
      'State',
      'PinCode',
      'EDD',
      'EDD Breached',
      'Prior RTO',
      'Attempt Count',
      'NDR 1 Remark',
      'Risk Flags',
      'Recommended Action',
    ];
    const lines = [headers.join(',')];
    for (const o of activeList) {
      const flags = decodeRiskFlags(o).join(' | ');
      const action = recommendRescueAction(o);
      const vals = [
        o.orderId,
        o.day,
        o.status,
        o.outcome,
        o.source,
        o.paySeg,
        String(o.payableVal),
        o.courier,
        o.pickupCity,
        o.state,
        o.pin,
        o.eddDay,
        o.eddBreached ? 'Yes' : 'No',
        o.hasPriorRto ? 'Yes' : 'No',
        String(o.attempts),
        `"${(o.ndr1 || '').replace(/"/g, '""')}"`,
        `"${flags.replace(/"/g, '""')}"`,
        `"${action.replace(/"/g, '""')}"`,
      ];
      lines.push(vals.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mode === 'rescue' ? 'qs_live_inflight_rescue_queue.csv' : 'qs_filtered_orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Mode Switch + Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('rescue');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                mode === 'rescue'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Siren className="h-3.5 w-3.5" />
              Live In-Flight Rescue Queue ({inFlightAll.filter((o) => o.riskMask > 0).length} flagged)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('explorer');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                mode === 'explorer'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Full Filtered Order Explorer ({orders.length.toLocaleString('en-IN')})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-indigo-500">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Order #, Pin, SKU, User, NDR..."
                className="w-56 bg-transparent text-xs text-slate-800 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV ({activeList.length.toLocaleString('en-IN')})
            </button>
          </div>
        </div>

        {mode === 'rescue' ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            {[
              { id: 'ANY_FLAG', label: `All Flagged (${inFlightAll.filter((o) => o.riskMask > 0).length})` },
              { id: 'MULTI_FLAG', label: `Critical >=2 Flags (${inFlightAll.filter((o) => decodeRiskFlags(o).length >= 2).length})` },
              { id: 'HOSKOTE_DTDC', label: `Hoskote+DTDC_Surface (${inFlightAll.filter((o) => (o.riskMask & 1) !== 0).length})` },
              { id: 'EDD_BREACH', label: `EDD Breached (${inFlightAll.filter((o) => (o.riskMask & 16) !== 0).length})` },
              { id: 'ACTIVE_NDR', label: `Active NDR (${inFlightAll.filter((o) => (o.riskMask & 4) !== 0).length})` },
              { id: 'PRIOR_RTO', label: `Prior-RTO User (${inFlightAll.filter((o) => (o.riskMask & 2) !== 0).length})` },
              { id: 'COD', label: `COD In-Flight (${inFlightAll.filter((o) => (o.riskMask & 8) !== 0).length})` },
              { id: 'ALL', label: `All In-Flight (${inFlightAll.length})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setFlagFilter(pill.id);
                  setPage(1);
                }}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  flagFilter === pill.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Data Table */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-2.5 py-2.5">Order Number</th>
                <th className="px-2.5 py-2.5">Order Date</th>
                <th className="px-2.5 py-2.5">Status</th>
                <th className="px-2.5 py-2.5">Source / Pay</th>
                <th className="px-2.5 py-2.5 text-right">Payable</th>
                <th className="px-2.5 py-2.5">WH / Courier</th>
                <th className="px-2.5 py-2.5">Geo / User</th>
                <th className="px-2.5 py-2.5">Risk Flags / NDR</th>
                <th className="px-2.5 py-2.5">Action / Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {visibleRows.map((o) => {
                const flags = decodeRiskFlags(o);
                return (
                  <tr key={o.orderId} className="hover:bg-slate-50">
                    <td className="px-2.5 py-2 font-mono text-[11px] font-bold text-slate-900">
                      {o.orderId}
                      <div className="font-sans text-[10px] font-normal text-slate-500">
                        {o.primarySku}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-slate-600">
                      {o.day}
                      {o.eddDay ? (
                        <div className="text-[10px] text-slate-400">EDD: {o.eddDay}</div>
                      ) : null}
                    </td>
                    <td className="px-2.5 py-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          o.outcome === 'Delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : o.outcome === 'RTO'
                              ? 'bg-rose-100 text-rose-800'
                              : o.outcome === 'In-Flight'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-slate-700">
                      <div>{o.source.replace('SUGARFIT_', '')}</div>
                      <span
                        className={`text-[10px] font-semibold ${
                          o.paySeg === 'COD'
                            ? 'text-rose-700'
                            : o.paySeg === 'PrePaid_ZeroVal'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {o.paySeg === 'PrePaid_ZeroVal' ? 'PrePaid ₹0' : o.paySeg}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-slate-900">
                      {formatINRFull(o.payableVal)}
                    </td>
                    <td className="px-2.5 py-2 text-slate-700">
                      <div>{o.pickupCity}</div>
                      <div className="text-[11px] font-medium text-slate-900">{o.courier}</div>
                    </td>
                    <td className="px-2.5 py-2 text-slate-600">
                      <div>
                        {o.pin} · {o.state}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">{o.userMasked}</div>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex flex-wrap gap-1">
                        {flags.length === 0 ? (
                          <span className="text-[11px] text-slate-400">Clean</span>
                        ) : (
                          flags.map((f) => (
                            <span
                              key={f}
                              className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800"
                            >
                              {f}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-[11px] text-slate-700">
                      {mode === 'rescue' ? recommendRescueAction(o) : o.ndrSub}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {(safePage - 1) * pageSize + (visibleRows.length ? 1 : 0)}–
            {(safePage - 1) * pageSize + visibleRows.length} of{' '}
            {activeList.length.toLocaleString('en-IN')} rows
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium disabled:opacity-40"
            >
              Prev
            </button>
            <span className="tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
