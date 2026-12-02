import React, { useMemo, useState } from 'react';
import { MapPin, Package, Truck, Warehouse } from 'lucide-react';
import type { FilterState, OrderRecord, RawPayload } from '../types';
import { formatINRFull, groupByField } from '../lib/analytics';

interface LogisticsGeoTabProps {
  orders: OrderRecord[];
  meta: RawPayload['meta'];
  onQuickFilter: (patch: Partial<FilterState>) => void;
}

export const LogisticsGeoTab: React.FC<LogisticsGeoTabProps> = ({
  orders,
  meta,
  onQuickFilter,
}) => {
  const [minPinOrders, setMinPinOrders] = useState(10);
  const [pinSortBy, setPinSortBy] = useState<'rto' | 'rtoPct'>('rto');
  const [skuSearch, setSkuSearch] = useState('');

  // 1. Courier Performance Table
  const courierStats = useMemo(() => {
    const groups = groupByField(orders, (o) => o.courier).sort((a, b) => b.orders - a.orders);
    return groups.map((g) => {
      const sub = orders.filter((o) => o.courier === g.key);
      const silent = sub.filter((o) => o.outcome === 'RTO' && o.attempts === 0).length;
      const prepaidPaid = sub.filter((o) => o.paySeg === 'PrePaid_Paid');
      const prepaidPaidRto = prepaidPaid.filter((o) => o.outcome === 'RTO').length;
      const codOrders = sub.filter((o) => o.paySeg === 'COD');
      const codRto = codOrders.filter((o) => o.outcome === 'RTO').length;
      return {
        ...g,
        silentRto: silent,
        silentPctOfRto: g.rto ? (silent / g.rto) * 100 : 0,
        prepaidPaidN: prepaidPaid.length,
        prepaidPaidRtoPct: prepaidPaid.length ? (prepaidPaidRto / prepaidPaid.length) * 100 : 0,
        codN: codOrders.length,
        codRtoPct: codOrders.length ? (codRto / codOrders.length) * 100 : 0,
      };
    });
  }, [orders]);

  // 2. Warehouse x Courier Matrix
  const whCourierMatrix = useMemo(() => {
    const warehouses = ['Hoskote', 'Gurugram', 'Thane'];
    const topCouriers = [
      'DelhiveryENT',
      'ATS',
      'DTDC_Surface',
      'ShadowfaxBig4',
      'Delhiverysurface250gms',
      'Ekartsurface',
      'DTDC',
    ];
    return topCouriers.map((c) => {
      const cells: Record<string, { n: number; rto: number; closed: number; closedPct: number; inf: number }> = {};
      for (const w of warehouses) {
        const sub = orders.filter((o) => o.courier === c && o.pickupCity === w);
        const rto = sub.filter((o) => o.outcome === 'RTO').length;
        const del = sub.filter((o) => o.outcome === 'Delivered').length;
        const inf = sub.filter((o) => o.outcome === 'In-Flight').length;
        const closed = rto + del;
        cells[w] = {
          n: sub.length,
          rto,
          closed,
          closedPct: closed ? (rto / closed) * 100 : 0,
          inf,
        };
      }
      return { courier: c, cells };
    });
  }, [orders]);

  // 3. Warehouse Summary
  const warehouseStats = useMemo(() => {
    return groupByField(orders, (o) => o.pickupCity)
      .map((g) => {
        const sub = orders.filter((o) => o.pickupCity === g.key);
        const eddB = sub.filter((o) => o.eddBreached).length;
        return {
          ...g,
          eddBreachPct: sub.length ? (eddB / sub.length) * 100 : 0,
        };
      })
      .sort((a, b) => b.rto - a.rto);
  }, [orders]);

  // 4. State Leaderboard
  const stateStats = useMemo(
    () => groupByField(orders, (o) => o.state).sort((a, b) => b.rto - a.rto).slice(0, 15),
    [orders]
  );

  // 5. PinCode Hotspots
  const pincodeStats = useMemo(() => {
    const map = new Map<
      string,
      { pin: string; state: string; city: string; orders: number; rto: number; del: number; cod: number; gmvRto: number }
    >();
    for (const o of orders) {
      if (!o.pin || o.pin === 'nan' || o.pin === 'None') continue;
      let cur = map.get(o.pin);
      if (!cur) {
        cur = {
          pin: o.pin,
          state: o.state,
          city: o.city,
          orders: 0,
          rto: 0,
          del: 0,
          cod: 0,
          gmvRto: 0,
        };
        map.set(o.pin, cur);
      }
      cur.orders++;
      if (o.paySeg === 'COD') cur.cod++;
      if (o.outcome === 'RTO') {
        cur.rto++;
        cur.gmvRto += o.payableVal;
      } else if (o.outcome === 'Delivered') cur.del++;
    }
    return Array.from(map.values())
      .filter((p) => p.orders >= minPinOrders)
      .map((p) => ({
        ...p,
        rtoPct: p.orders ? (p.rto / p.orders) * 100 : 0,
      }))
      .sort((a, b) =>
        pinSortBy === 'rto'
          ? b.rto - a.rto || b.rtoPct - a.rtoPct
          : b.rtoPct - a.rtoPct || b.rto - a.rto
      )
      .slice(0, 20);
  }, [orders, minPinOrders, pinSortBy]);

  return (
    <div className="flex flex-col gap-5">
      {/* Warehouse x Courier Controlled Heatmap */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <Warehouse className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                1. Warehouse &times; Courier Closed-Order RTO % Heatmap
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Separates genuine courier defects from warehouse mix. Look at Hoskote &times; DTDC_Surface (60.6% closed RTO + 96 currently In-Flight!). Click any cell to cross-filter.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {warehouseStats.map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => onQuickFilter({ pickupCity: w.key })}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs hover:border-indigo-300"
              >
                <span className="font-bold text-slate-800">{w.key}:</span>
                <span
                  className={`font-semibold tabular-nums ${
                    w.rtoPct >= 8.5 ? 'text-rose-700' : 'text-slate-700'
                  }`}
                >
                  {w.rto}/{w.orders} ({w.rtoPct.toFixed(2)}%)
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Courier Partner</th>
                <th className="px-3 py-2.5 text-center">Hoskote (Bengaluru)</th>
                <th className="px-3 py-2.5 text-center">Gurugram (NCR)</th>
                <th className="px-3 py-2.5 text-center">Thane (Mumbai)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {whCourierMatrix.map((row) => (
                <tr key={row.courier} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{row.courier}</td>
                  {(['Hoskote', 'Gurugram', 'Thane'] as const).map((wh) => {
                    const c = row.cells[wh];
                    const tone =
                      c.closed < 10
                        ? 'bg-slate-50 text-slate-500'
                        : c.closedPct >= 25
                          ? 'bg-rose-600 text-white font-bold'
                          : c.closedPct >= 12
                            ? 'bg-rose-100 text-rose-900 font-semibold'
                            : c.closedPct >= 8
                              ? 'bg-amber-100 text-amber-900 font-medium'
                              : 'bg-emerald-50 text-emerald-900 font-medium';
                    return (
                      <td key={wh} className="px-2 py-1.5 text-center">
                        {c.n === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onQuickFilter({ courier: row.courier, pickupCity: wh })}
                            className={`inline-flex w-full flex-col items-center justify-center rounded-lg px-2 py-1.5 text-xs transition hover:opacity-90 ${tone}`}
                          >
                            <span>
                              {c.closedPct.toFixed(1)}% ({c.rto}/{c.closed} closed)
                            </span>
                            {c.inf > 0 ? (
                              <span className="text-[10px] opacity-80">
                                +{c.inf} in-flight
                              </span>
                            ) : null}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Controlled Courier Scorecard */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-1.5">
          <Truck className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            2. Courier Scorecard (Controlled by Pay Segment &amp; Silent 0-Attempt RTO %)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Courier</th>
                <th className="px-3 py-2.5 text-right">Orders</th>
                <th className="px-3 py-2.5 text-right">RTOs</th>
                <th className="px-3 py-2.5 text-right">All RTO %</th>
                <th className="px-3 py-2.5 text-right">PrePaid &gt;₹0 RTO %</th>
                <th className="px-3 py-2.5 text-right">COD RTO %</th>
                <th className="px-3 py-2.5 text-right">0-Attempt Silent RTO</th>
                <th className="px-3 py-2.5 text-right">Cancelled</th>
                <th className="px-3 py-2.5 text-right">RTO Payable GMV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {courierStats.map((c) => (
                <tr key={c.key} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    <button
                      type="button"
                      onClick={() => onQuickFilter({ courier: c.key })}
                      className="hover:text-indigo-600 hover:underline"
                    >
                      {c.key}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right">{c.orders.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2 text-right font-bold text-slate-900">{c.rto}</td>
                  <td className="px-3 py-2 text-right">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-semibold ${
                        c.rtoPct >= 12
                          ? 'bg-rose-100 text-rose-800'
                          : c.rtoPct >= 8
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {c.rtoPct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right text-slate-700">
                    {c.prepaidPaidN > 0 ? `${c.prepaidPaidRtoPct.toFixed(2)}% (${c.prepaidPaidN})` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-700">
                    {c.codN > 0 ? `${c.codRtoPct.toFixed(1)}% (${c.codN})` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {c.rto > 0 ? (
                      <span className={c.silentPctOfRto >= 50 ? 'font-bold text-rose-700' : 'text-slate-700'}>
                        {c.silentRto} ({c.silentPctOfRto.toFixed(0)}%)
                      </span>
                    ) : (
                      '0'
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-600">{c.cancelled}</td>
                  <td className="px-3 py-2 text-right font-medium text-slate-800">
                    {formatINRFull(c.rtoGmv)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* State & Pincode Hotspots */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Top States (5 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-rose-600" />
            <h2 className="text-sm font-bold text-slate-900">
              3. Top States by RTO Volume (Filtered)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <th className="px-2.5 py-2">State</th>
                  <th className="px-2.5 py-2 text-right">Orders</th>
                  <th className="px-2.5 py-2 text-right">RTO</th>
                  <th className="px-2.5 py-2 text-right">RTO %</th>
                  <th className="px-2.5 py-2 text-right">COD %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {stateStats.map((s) => (
                  <tr key={s.key} className="hover:bg-slate-50">
                    <td className="px-2.5 py-1.5 font-semibold text-slate-800">
                      <button
                        type="button"
                        onClick={() => onQuickFilter({ state: s.key })}
                        className="hover:text-indigo-600 hover:underline"
                      >
                        {s.key}
                      </button>
                    </td>
                    <td className="px-2.5 py-1.5 text-right">{s.orders.toLocaleString('en-IN')}</td>
                    <td className="px-2.5 py-1.5 text-right font-bold text-rose-700">{s.rto}</td>
                    <td className="px-2.5 py-1.5 text-right">{s.rtoPct.toFixed(2)}%</td>
                    <td className="px-2.5 py-1.5 text-right text-slate-600">
                      {s.orders ? ((s.cod / s.orders) * 100).toFixed(1) : '0.0'}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* High-Risk PinCodes (7 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-bold text-slate-900">
                4. High-Risk PinCode Blacklist Candidates
              </h2>
              <p className="text-xs text-slate-500">
                PinCodes ideal for disabling COD or mandating OTP address confirmation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600">
                Min Orders:
                <select
                  value={minPinOrders}
                  onChange={(e) => setMinPinOrders(Number(e.target.value))}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold"
                >
                  <option value={5}>&ge; 5</option>
                  <option value={10}>&ge; 10</option>
                  <option value={20}>&ge; 20</option>
                  <option value={35}>&ge; 35</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => setPinSortBy(pinSortBy === 'rto' ? 'rtoPct' : 'rto')}
                className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sorted by: {pinSortBy === 'rto' ? 'RTO Volume' : 'RTO %'}
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-2.5 py-2">PinCode</th>
                  <th className="px-2.5 py-2">City / State</th>
                  <th className="px-2.5 py-2 text-right">Orders</th>
                  <th className="px-2.5 py-2 text-right">RTO</th>
                  <th className="px-2.5 py-2 text-right">RTO %</th>
                  <th className="px-2.5 py-2 text-right">COD</th>
                  <th className="px-2.5 py-2 text-right">RTO GMV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {pincodeStats.map((p) => (
                  <tr key={p.pin} className="hover:bg-slate-50">
                    <td className="px-2.5 py-1.5 font-mono font-bold text-slate-900">{p.pin}</td>
                    <td className="px-2.5 py-1.5 text-slate-600">
                      {p.city}, {p.state}
                    </td>
                    <td className="px-2.5 py-1.5 text-right">{p.orders}</td>
                    <td className="px-2.5 py-1.5 text-right font-bold text-rose-700">{p.rto}</td>
                    <td className="px-2.5 py-1.5 text-right font-semibold">
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          p.rtoPct >= 25
                            ? 'bg-rose-100 text-rose-800'
                            : p.rtoPct >= 15
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.rtoPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-right text-slate-600">{p.cod}</td>
                    <td className="px-2.5 py-1.5 text-right">{formatINRFull(p.gmvRto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SKU Line-Item Matrix (All 42 SKUs across 20,736 line items from meta) */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <Package className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                5. SKU-Level Line-Item RTO Matrix (All {meta.sku_table.length} SKUs &middot; 20,736 Valid QS Rows)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Note why Vitamin D3 (17.4%), Gift Card (17.5%), and Magnesium 5X (15.2%) spike: heavy overlap with SUGARFIT_CMT ₹0 dispatches &amp; Hoskote + DTDC_Surface!
            </p>
          </div>
          <input
            type="text"
            value={skuSearch}
            onChange={(e) => setSkuSearch(e.target.value)}
            placeholder="Filter SKU name..."
            className="w-48 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2 text-right">Line Items</th>
                <th className="px-3 py-2 text-right">Units</th>
                <th className="px-3 py-2 text-right">RTO Lines</th>
                <th className="px-3 py-2 text-right">RTO %</th>
                <th className="px-3 py-2 text-right">COD Lines</th>
                <th className="px-3 py-2 text-right">₹0 Program Lines</th>
                <th className="px-3 py-2 text-right">CMT Lines</th>
                <th className="px-3 py-2 text-right">Hoskote+DTDC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {meta.sku_table
                .filter((s) =>
                  skuSearch.trim() === ''
                    ? true
                    : s.SKU.toLowerCase().includes(skuSearch.trim().toLowerCase())
                )
                .map((s) => (
                <tr key={s.SKU} className="hover:bg-slate-50">
                  <td className="px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-800">
                    {s.SKU}
                  </td>
                  <td className="px-3 py-1.5 text-right">{s.lines.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-1.5 text-right">{s.units.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-1.5 text-right font-bold text-rose-700">{s.rto}</td>
                  <td className="px-3 py-1.5 text-right">
                    <span
                      className={`rounded px-1.5 py-0.5 font-semibold ${
                        s.rto_pct >= 12
                          ? 'bg-rose-100 text-rose-800'
                          : s.rto_pct >= 8.5
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {s.rto_pct.toFixed(2)}%
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-right">{s.cod}</td>
                  <td className="px-3 py-1.5 text-right">{s.zero_val}</td>
                  <td className="px-3 py-1.5 text-right">{s.cmt}</td>
                  <td className="px-3 py-1.5 text-right font-medium text-amber-800">
                    {s.hoskote_dtdc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
