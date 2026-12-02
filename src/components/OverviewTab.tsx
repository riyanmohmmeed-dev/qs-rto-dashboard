import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  PackageCheck,
  RotateCcw,
} from 'lucide-react';
import type { FilterState, OrderRecord, RawPayload } from '../types';
import { formatINR, formatINRFull, groupByField, type KpiSummary } from '../lib/analytics';
import { KpiCard } from './KpiCard';

interface OverviewTabProps {
  orders: OrderRecord[];
  kpis: KpiSummary;
  meta: RawPayload['meta'];
  onNavigateTab: (tab: string) => void;
  onQuickFilter: (patch: Partial<FilterState>) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  orders,
  kpis,
  meta,
  onNavigateTab,
  onQuickFilter,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // Daily series sorted chronologically
  const dailySeries = useMemo(() => {
    const groups = groupByField(orders, (o) => o.day);
    return groups
      .filter((g) => g.key && g.key.length === 10)
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [orders]);

  const activeDayRow = useMemo(() => {
    if (!dailySeries.length) return null;
    if (hoveredDay) {
      const found = dailySeries.find((d) => d.key === hoveredDay);
      if (found) return found;
    }
    return dailySeries.reduce((best, cur) => (cur.rto > best.rto ? cur : best), dailySeries[0]);
  }, [dailySeries, hoveredDay]);

  // Source x Pay Segment Matrix
  const sourceMatrix = useMemo(() => {
    const sources = ['SUGARFIT_LMS_SHOPIFY_AF', 'SUGARFIT_APP', 'SUGARFIT_BACKEND', 'SUGARFIT_CMT', 'SUGARFIT_ALBUS_CONSUMABLE'];
    return sources.map((src) => {
      const sub = orders.filter((o) => o.source === src);
      const calc = (seg: string) => {
        const segOrders = sub.filter((o) => o.paySeg === seg);
        const rto = segOrders.filter((o) => o.outcome === 'RTO').length;
        const del = segOrders.filter((o) => o.outcome === 'Delivered').length;
        const closed = rto + del;
        const gmvRto = segOrders
          .filter((o) => o.outcome === 'RTO')
          .reduce((acc, o) => acc + o.payableVal, 0);
        return {
          total: segOrders.length,
          rto,
          del,
          pct: segOrders.length ? (rto / segOrders.length) * 100 : 0,
          closedPct: closed ? (rto / closed) * 100 : 0,
          gmvRto,
        };
      };
      const allRto = sub.filter((o) => o.outcome === 'RTO').length;
      return {
        source: src,
        total: sub.length,
        allRto,
        allPct: sub.length ? (allRto / sub.length) * 100 : 0,
        cod: calc('COD'),
        paid: calc('PrePaid_Paid'),
        zero: calc('PrePaid_ZeroVal'),
      };
    });
  }, [orders]);

  // Pay Segment Summary
  const payGroups = useMemo(
    () =>
      groupByField(orders, (o) => o.paySeg).sort((a, b) => b.rto - a.rto),
    [orders]
  );

  // Xray Pre-QS Funnel totals from meta
  const xrayTotals = useMemo(() => {
    let selfCnt = 0;
    let notCreatedDelivery = 0;
    let failed = 0;
    let success = 0;
    for (const r of meta.xray_funnel) {
      if (r['Fulfilment type'] === 'SELF') selfCnt += r.rows;
      else if (r['Fulfillment dashboard status'] === 'NOT CREATED') notCreatedDelivery += r.rows;
      else if (r['Fulfillment dashboard status'] === 'FAILED') failed += r.rows;
      else if (r['Fulfillment dashboard status'] === 'SUCCESS') success += r.rows;
    }
    return { selfCnt, notCreatedDelivery, failed, success };
  }, [meta.xray_funnel]);

  // SVG chart dimensions
  const maxDailyOrders = Math.max(1, ...dailySeries.map((d) => d.orders));
  const maxDailyRtoPct = Math.max(20, ...dailySeries.map((d) => d.rtoPct));
  const chartW = 860;
  const chartH = 220;
  const padL = 38;
  const padR = 38;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const customerPct = kpis.rto ? (kpis.customerRtoCount / kpis.rto) * 100 : 0;
  const opsPct = kpis.rto ? (kpis.opsRtoCount / kpis.rto) * 100 : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Top 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="QS Shipments (Filtered)"
          value={kpis.totalOrders.toLocaleString('en-IN')}
          badge={`${formatINR(kpis.totalPayableGmv)}`}
          subline={`Closed: ${kpis.closedOrders.toLocaleString('en-IN')} | Cancelled: ${kpis.cancelled} | Lost/Dmg: ${kpis.lostDamaged}`}
          tone="neutral"
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <KpiCard
          label="Delivered Orders"
          value={kpis.delivered.toLocaleString('en-IN')}
          badge={`${kpis.deliveryPctClosed.toFixed(1)}% closed`}
          subline={`${kpis.deliveryPctAll.toFixed(1)}% of all filtered shipments (Delivered + DELIVERED)`}
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
        />
        <KpiCard
          label="Total RTO Volume & Rate"
          value={kpis.rto.toLocaleString('en-IN')}
          badge={`${kpis.rtoPctAll.toFixed(2)}% all · ${kpis.rtoPctClosed.toFixed(2)}% closed`}
          subline={`PrePaid Paid: ${kpis.rtoPrepaidPaidCount} | COD: ${kpis.rtoCodCount} | PrePaid ₹0: ${kpis.rtoZeroValCount}`}
          tone="rose"
          icon={<RotateCcw className="h-4 w-4 text-rose-600" />}
        />
        <KpiCard
          label="Payable GMV in RTO"
          value={formatINR(kpis.rtoPayableGmv)}
          badge={`${kpis.rtoZeroValCount} ₹0 orders`}
          subline={`Listing value: ${formatINRFull(kpis.rtoListVal)} (incl. ${formatINRFull(
            kpis.rtoListVal - kpis.rtoPayableGmv > 0 ? kpis.rtoListVal - kpis.rtoPayableGmv : 0
          )} discount/₹0 list delta)`}
          tone="rose"
          icon={<IndianRupee className="h-4 w-4 text-rose-600" />}
        />
        <KpiCard
          label="Active In-Flight Watch"
          value={kpis.inFlight.toLocaleString('en-IN')}
          badge={`${kpis.inFlightFlagged} flagged`}
          subline={`${kpis.inFlightEddBreached} already past EDD (<Dec 2) · ${formatINR(kpis.inFlightPayableGmv)} exposed`}
          tone="amber"
          icon={<Clock className="h-4 w-4 text-amber-600" />}
        />
      </div>

      {/* Twin Findings Alert Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
            <AlertTriangle className="h-4 w-4 text-indigo-700" />
            Where Customer &amp; Ops RTO Concentrates (Verified Root Drivers)
          </div>
          <p className="text-xs leading-relaxed text-indigo-900">
            In this slice ({kpis.rto.toLocaleString('en-IN')} RTOs),{' '}
            <strong className="font-semibold">
              {kpis.rto
                ? (((kpis.rtoPrepaidPaidCount + kpis.rtoZeroValCount) / kpis.rto) * 100).toFixed(1)
                : '0.0'}
              % ({(kpis.rtoPrepaidPaidCount + kpis.rtoZeroValCount).toLocaleString('en-IN')} /{' '}
              {kpis.rto.toLocaleString('en-IN')}) are PrePaid
            </strong>{' '}
            (across paid + ₹0 program kits), while{' '}
            <strong className="font-semibold">
              {kpis.rtoCodCount.toLocaleString('en-IN')} ({kpis.rto ? ((kpis.rtoCodCount / kpis.rto) * 100).toFixed(1) : '0.0'}%) are COD
            </strong>
            . Globally, the sharpest spikes sit in{' '}
            <strong className="font-semibold">SUGARFIT_CMT ₹0 (16.35%)</strong>,{' '}
            <strong className="font-semibold">Prior-RTO repeat users (28.08%, OR 5.43x)</strong>,{' '}
            <strong className="font-semibold">Hoskote + DTDC_Surface (60.6% closed)</strong>, and{' '}
            <strong className="font-semibold">COD (25.83%, OR 8.13x)</strong>.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('playbook')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            Simulate 37–52% RTO Cut
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('rescue')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Rescue {kpis.inFlightFlagged} In-Flight Now
          </button>
        </div>
      </div>

      {/* Daily Volume & RTO Trend + Customer vs Ops Attribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Daily Trend Chart (8 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-bold text-slate-900">
                Daily Shipment Volume &amp; RTO % Trend ({dailySeries.length} days)
              </h2>
              <p className="text-xs text-slate-500">
                Bars = daily orders (left axis) · Line = RTO % (right axis). Hover or click any day to inspect.
              </p>
            </div>
            {activeDayRow ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs tabular-nums">
                <span className="font-bold text-slate-800">{activeDayRow.key}</span>
                <span className="text-slate-600">Orders: {activeDayRow.orders}</span>
                <span className="font-semibold text-rose-600">
                  RTO: {activeDayRow.rto} ({activeDayRow.rtoPct.toFixed(1)}%)
                </span>
                <span className="text-slate-500">COD: {activeDayRow.cod}</span>
              </div>
            ) : null}
          </div>

          <div className="w-full overflow-x-auto">
            {dailySeries.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                No orders match the current filter selection.
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-56 w-full min-w-[540px]"
                onMouseLeave={() => setHoveredDay(null)}
              >
                {/* Horizontal Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + plotH * (1 - t);
                  const ordTick = Math.round(maxDailyOrders * t);
                  const pctTick = Math.round(maxDailyRtoPct * t);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={y}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={t === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] tabular-nums"
                      >
                        {ordTick}
                      </text>
                      <text
                        x={chartW - padR + 6}
                        y={y + 3}
                        textAnchor="start"
                        className="fill-rose-500 text-[10px] tabular-nums"
                      >
                        {pctTick}%
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {dailySeries.map((d, idx) => {
                  const step = plotW / dailySeries.length;
                  const barW = Math.max(2, step * 0.68);
                  const x = padL + idx * step + (step - barW) / 2;
                  const hAll = (d.orders / maxDailyOrders) * plotH;
                  const hRto = (d.rto / maxDailyOrders) * plotH;
                  const isActive = activeDayRow?.key === d.key;
                  return (
                    <g
                      key={d.key}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDay(d.key)}
                      onClick={() => onQuickFilter({ dateFrom: d.key, dateTo: d.key })}
                    >
                      <rect
                        x={x}
                        y={padT + plotH - hAll}
                        width={barW}
                        height={Math.max(1, hAll)}
                        rx={1}
                        fill={isActive ? '#6366f1' : '#cbd5e1'}
                      />
                      {d.rto > 0 ? (
                        <rect
                          x={x}
                          y={padT + plotH - hRto}
                          width={barW}
                          height={Math.max(1.5, hRto)}
                          rx={1}
                          fill="#e11d48"
                        />
                      ) : null}
                    </g>
                  );
                })}

                {/* RTO % Line */}
                <polyline
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth={1.75}
                  points={dailySeries
                    .map((d, idx) => {
                      const step = plotW / dailySeries.length;
                      const cx = padL + idx * step + step / 2;
                      const cy = padT + plotH - Math.min(1, d.rtoPct / maxDailyRtoPct) * plotH;
                      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* X-axis sample labels */}
                {dailySeries
                  .filter((_, idx) => idx === 0 || idx === dailySeries.length - 1 || idx % 14 === 0)
                  .map((d) => {
                    const idx = dailySeries.indexOf(d);
                    const step = plotW / dailySeries.length;
                    const cx = padL + idx * step + step / 2;
                    return (
                      <text
                        key={d.key}
                        x={cx}
                        y={chartH - 6}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] tabular-nums"
                      >
                        {d.key.slice(5)}
                      </text>
                    );
                  })}
              </svg>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" /> Total Daily Shipments
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" /> RTO Volume &amp; RTO % Line
            </span>
            <span className="text-slate-400">
              Tip: Click any bar to lock filter to that single day (e.g., Oct 9 = 1,041 orders, 131 RTOs).
            </span>
          </div>
        </div>

        {/* Customer vs Ops Attribution + Pay Segment Card (4 cols) */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Customer vs Ops/Courier RTO Split
            </h2>
            <p className="text-xs text-slate-500">
              Mutually exclusive attribution of {kpis.rto.toLocaleString('en-IN')} filtered RTOs via NDR &amp; OMS logs.
            </p>

            {/* Proportional Bar */}
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${customerPct}%` }}
                className="bg-rose-600 transition-all"
                title={`Customer-driven: ${customerPct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${opsPct}%` }}
                className="bg-amber-500 transition-all"
                title={`Ops/Courier-driven: ${opsPct.toFixed(1)}%`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="flex flex-col gap-0.5 rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                <span className="text-[11px] font-semibold text-rose-700">Customer-Driven</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {kpis.customerRtoCount.toLocaleString('en-IN')} ({customerPct.toFixed(1)}%)
                </span>
                <span className="text-[11px] text-slate-600">
                  Refusal, unreachable, bad addr, OMS cancel
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
                <span className="text-[11px] font-semibold text-amber-800">Ops / Courier</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {kpis.opsRtoCount.toLocaleString('en-IN')} ({opsPct.toFixed(1)}%)
                </span>
                <span className="text-[11px] text-slate-600">
                  0-attempt silent RTO, courier/OTP friction
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              RTO Breakdown by Pay Segment
            </h3>
            <div className="flex flex-col gap-2">
              {payGroups.map((g) => {
                const label =
                  g.key === 'PrePaid_Paid'
                    ? 'PrePaid (>₹0)'
                    : g.key === 'PrePaid_ZeroVal'
                      ? 'PrePaid (₹0 Program)'
                      : 'COD';
                const barTone =
                  g.key === 'COD'
                    ? 'bg-rose-600'
                    : g.key === 'PrePaid_ZeroVal'
                      ? 'bg-amber-500'
                      : 'bg-indigo-500';
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => onQuickFilter({ paySeg: g.key })}
                    className="flex flex-col gap-1 rounded-lg border border-slate-100 p-2 text-left transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {g.rto} / {g.orders.toLocaleString('en-IN')} ({g.rtoPct.toFixed(2)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${Math.min(100, g.rtoPct * 3)}%` }}
                        className={`h-full ${barTone}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Source x Pay Segment Risk Matrix */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-bold text-slate-900">
              OMS Source &times; Payment Segment Risk Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Exposes why raw channel averages mislead: Shopify PrePaid is 3.83% (best!), while Shopify COD is 26.96% and CMT ₹0 is 16.35%. Click any cell to filter.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Source (Xray OMS)</th>
                <th className="px-3 py-2.5 text-right">Total Orders</th>
                <th className="px-3 py-2.5 text-right">Total RTO (Rate)</th>
                <th className="px-3 py-2.5 text-right">COD (RTO / Orders)</th>
                <th className="px-3 py-2.5 text-right">PrePaid &gt;₹0 (RTO / Orders)</th>
                <th className="px-3 py-2.5 text-right">PrePaid ₹0 (RTO / Orders)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sourceMatrix.map((row) => (
                <tr key={row.source} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold text-slate-800">
                    <button
                      type="button"
                      onClick={() => onQuickFilter({ source: row.source })}
                      className="text-left hover:text-indigo-600 hover:underline"
                    >
                      {row.source}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-700">
                    {row.total.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    <span
                      className={
                        row.allPct >= 12
                          ? 'text-rose-700'
                          : row.allPct >= 7
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }
                    >
                      {row.allRto} ({row.allPct.toFixed(2)}%)
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {row.cod.total > 0 ? (
                      <button
                        type="button"
                        onClick={() => onQuickFilter({ source: row.source, paySeg: 'COD' })}
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          row.cod.pct >= 20
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.cod.rto}/{row.cod.total} ({row.cod.pct.toFixed(1)}%)
                      </button>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {row.paid.total > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onQuickFilter({ source: row.source, paySeg: 'PrePaid_Paid' })
                        }
                        className={`rounded-md px-2 py-0.5 font-medium ${
                          row.paid.pct >= 7
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {row.paid.rto}/{row.paid.total.toLocaleString('en-IN')} ({row.paid.pct.toFixed(2)}%)
                      </button>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {row.zero.total > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onQuickFilter({ source: row.source, paySeg: 'PrePaid_ZeroVal' })
                        }
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          row.zero.pct >= 12
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.zero.rto}/{row.zero.total.toLocaleString('en-IN')} ({row.zero.pct.toFixed(2)}%)
                      </button>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full Xray-to-QS Funnel Context */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-bold text-slate-900">
            End-to-End Dataset Reconciliation: Xray OMS (28,183) &rarr; QS Leap (17,077 Orders)
          </h2>
          <p className="text-xs text-slate-500">
            Full funnel across both sheets in Copy of QS dump.xlsx (20,736 valid SKU rows = 17,077 unique orders; 3,328 trailing blank Excel formula rows excluded).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="text-[11px] font-medium text-slate-500">Xray OMS Total Rows</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {meta.totals.xray_total_rows.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-slate-500">27,860 unique CF orders (316 split rows)</span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="text-[11px] font-medium text-slate-500">SELF Fulfilment (No QS)</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {xrayTotals.selfCnt.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-slate-500">1,246 Confirmed · 74 Booked</span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="text-[11px] font-medium text-slate-500">Partner NOT CREATED</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {xrayTotals.notCreatedDelivery.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-slate-500">{xrayTotals.failed} FAILED API calls</span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <span className="text-[11px] font-medium text-slate-500">QS Created (Xray SUCCESS)</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums">
              {xrayTotals.success.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-slate-500">{meta.totals.xray_unmatched_qs_id} not yet in QS dump</span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3">
            <span className="text-[11px] font-medium text-indigo-700">QS Leap Unique Orders</span>
            <span className="text-lg font-bold text-indigo-950 tabular-nums">
              {meta.totals.qs_unique_orders.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-indigo-700">
              {meta.totals.xray_matched_qs.toLocaleString('en-IN')} matched Xray + 1 QS-only
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-rose-200 bg-rose-50/60 p-3">
            <span className="text-[11px] font-medium text-rose-700">Global RTO (All / Closed)</span>
            <span className="text-lg font-bold text-rose-900 tabular-nums">
              {meta.totals.rto.toLocaleString('en-IN')} (7.66%)
            </span>
            <span className="text-[11px] text-rose-700">8.07% of 16,210 closed</span>
          </div>
        </div>
      </div>
    </div>
  );
};
