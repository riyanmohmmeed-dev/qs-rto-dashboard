import React, { useMemo } from 'react';
import { Info, Repeat, ShieldAlert, TrendingUp } from 'lucide-react';
import type { OrderRecord, RawPayload } from '../types';
import { formatINRFull, groupByField } from '../lib/analytics';

interface CustomerRtoTabProps {
  orders: OrderRecord[];
  allOrders: OrderRecord[];
  meta: RawPayload['meta'];
}

export const CustomerRtoTab: React.FC<CustomerRtoTabProps> = ({
  orders,
  allOrders,
  meta,
}) => {
  // 1. MECE Root-Cause breakdown of RTO orders
  const rtoBreakdown = useMemo(() => {
    const rtoOrders = orders.filter((o) => o.outcome === 'RTO');
    const map = new Map<
      string,
      {
        sub: string;
        owner: string;
        count: number;
        cod: number;
        paid: number;
        zero: number;
        gmv: number;
      }
    >();
    for (const o of rtoOrders) {
      let cur = map.get(o.ndrSub);
      if (!cur) {
        cur = {
          sub: o.ndrSub,
          owner: o.ndrOwner,
          count: 0,
          cod: 0,
          paid: 0,
          zero: 0,
          gmv: 0,
        };
        map.set(o.ndrSub, cur);
      }
      cur.count++;
      cur.gmv += o.payableVal;
      if (o.paySeg === 'COD') cur.cod++;
      else if (o.paySeg === 'PrePaid_Paid') cur.paid++;
      else cur.zero++;
    }
    const list = Array.from(map.values()).sort((a, b) => b.count - a.count);
    return { total: rtoOrders.length, list };
  }, [orders]);

  // 2. NDR Recovery Funnel (all filtered orders where hasNdr1 is true)
  const ndrFunnel = useMemo(() => {
    const ndrOrders = orders.filter((o) => o.hasNdr1);
    const byCat = groupByField(ndrOrders, (o) => o.ndrSub)
      .map((g) => ({
        ...g,
        saveRate: g.delivered + g.rto > 0 ? (g.delivered / (g.delivered + g.rto)) * 100 : 0,
      }))
      .sort((a, b) => b.orders - a.orders);

    const byDepth = [1, 2, 3].map((d) => {
      const sub = ndrOrders.filter((o) => o.ndrDepth === d);
      const del = sub.filter((o) => o.outcome === 'Delivered').length;
      const rto = sub.filter((o) => o.outcome === 'RTO').length;
      return {
        depth: d,
        total: sub.length,
        delivered: del,
        rto,
        saveRate: del + rto > 0 ? (del / (del + rto)) * 100 : 0,
      };
    });

    return { totalNdr: ndrOrders.length, byCat, byDepth };
  }, [orders]);

  // 3. Repeat Customer Sequence (within filtered scope)
  const sequenceStats = useMemo(() => {
    const first = orders.filter((o) => o.userOrderSeq === 1);
    const repeatClean = orders.filter((o) => o.userOrderSeq >= 2 && !o.hasPriorRto);
    const repeatPriorRto = orders.filter((o) => o.userOrderSeq >= 2 && o.hasPriorRto);
    const row = (label: string, arr: OrderRecord[], note: string) => {
      const rto = arr.filter((o) => o.outcome === 'RTO').length;
      const del = arr.filter((o) => o.outcome === 'Delivered').length;
      return {
        label,
        orders: arr.length,
        rto,
        del,
        rtoPct: arr.length ? (rto / arr.length) * 100 : 0,
        note,
      };
    };
    return [
      row('1st Order in Dataset', first, 'Baseline customer acquisition orders'),
      row('2nd+ Order (No Prior RTO)', repeatClean, 'Healthy repeat buyers — lowest risk!'),
      row('2nd+ Order (Has Prior RTO)', repeatPriorRto, '5.43x higher risk — repeat-RTO death loop'),
    ];
  }, [orders]);

  // 4. SLA / EDD & Transit Curve (filtered)
  const slaBuckets = useMemo(() => {
    const withOfd = orders.filter((o) => o.transitHrs !== null && o.transitHrs >= 0);
    const defs = [
      { label: '0–2 Days', min: 0, max: 48 },
      { label: '2–4 Days', min: 48, max: 96 },
      { label: '4–6 Days', min: 96, max: 144 },
      { label: '6–10 Days', min: 144, max: 240 },
      { label: '>10 Days', min: 240, max: 99999 },
    ];
    return defs.map((d) => {
      const sub = withOfd.filter((o) => (o.transitHrs ?? 0) >= d.min && (o.transitHrs ?? 0) < d.max);
      const rto = sub.filter((o) => o.outcome === 'RTO').length;
      return {
        label: d.label,
        orders: sub.length,
        rto,
        rtoPct: sub.length ? (rto / sub.length) * 100 : 0,
      };
    });
  }, [orders]);

  const eddSplit = useMemo(() => {
    const onTime = orders.filter((o) => o.hasOfdEdd && !o.eddBreachedOfd);
    const breached = orders.filter((o) => o.hasOfdEdd && o.eddBreachedOfd);
    const noOfd = orders.filter((o) => !o.hasOfdEdd);
    const calc = (arr: OrderRecord[]) => {
      const rto = arr.filter((o) => o.outcome === 'RTO').length;
      return { n: arr.length, rto, pct: arr.length ? (rto / arr.length) * 100 : 0 };
    };
    return { onTime: calc(onTime), breached: calc(breached), noOfd: calc(noOfd) };
  }, [orders]);

  const customerOwnerTotal = rtoBreakdown.list
    .filter((r) => r.owner === 'Customer')
    .reduce((a, b) => a + b.count, 0);
  const opsOwnerTotal = rtoBreakdown.total - customerOwnerTotal;
  const custOwnerPct = rtoBreakdown.total ? (customerOwnerTotal / rtoBreakdown.total) * 100 : 0;
  const opsOwnerPct = rtoBreakdown.total ? (opsOwnerTotal / rtoBreakdown.total) * 100 : 0;

  // Logistic regression top factors
  const lrFactors = meta.logistic_model.factors;
  const maxOr = Math.max(2, ...lrFactors.map((f) => f.odds_ratio));

  // Global repeat user benchmark check
  const globalPriorRtoCount = useMemo(
    () => allOrders.filter((o) => o.hasPriorRto && o.outcome === 'RTO').length,
    [allOrders]
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Section 1: MECE Customer vs Ops Root-Cause Decomposition */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-bold text-slate-900">
              1. Exact MECE Decomposition of All {rtoBreakdown.total.toLocaleString('en-IN')} RTO Orders
            </h2>
            <p className="text-xs text-slate-500">
              Separating true Customer Intent/Availability RTOs from Silent 0-Attempt Courier &amp; Ops Failures.
            </p>
          </div>
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 tabular-nums">
            {custOwnerPct.toFixed(1)}% Customer/OMS &middot; {opsOwnerPct.toFixed(1)}% Courier/Ops
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Root-Cause Bucket</th>
                <th className="px-3 py-2.5">Owner</th>
                <th className="px-3 py-2.5 text-right">RTO Orders</th>
                <th className="px-3 py-2.5 text-right">% Share</th>
                <th className="px-3 py-2.5 text-right">COD</th>
                <th className="px-3 py-2.5 text-right">PrePaid &gt;₹0</th>
                <th className="px-3 py-2.5 text-right">PrePaid ₹0</th>
                <th className="px-3 py-2.5 text-right">Payable GMV</th>
                <th className="px-3 py-2.5">Primary Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {rtoBreakdown.list.map((row) => {
                const share = rtoBreakdown.total ? (row.count / rtoBreakdown.total) * 100 : 0;
                const fixHint =
                  row.sub.includes('Refusal')
                    ? 'Pre-dispatch COD/CMT confirm + prepay nudge (NDR save is only 3.2%)'
                    : row.sub.includes('Unreachable')
                      ? 'WhatsApp slot-picker + outbound call at NDR 1→2'
                      : row.sub.includes('0-Attempt')
                        ? 'Kill Hoskote+DTDC_Surface; enforce carrier NDR telemetry'
                        : row.sub.includes('Ambiguous')
                          ? 'ATS/Courier escalation + customer slot verification'
                          : row.sub.includes('Address')
                            ? 'Address quality check + pin confirmation for repeat-RTOs'
                            : row.sub.includes('OTP')
                              ? 'WhatsApp OTP resend on OFD morning (84.5% saveable)'
                              : row.sub.includes('OMS')
                                ? 'Sync Xray CANCELLED webhook before courier pickup'
                                : 'Carrier / Seller SLA enforcement';
                return (
                  <tr key={row.sub} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{row.sub}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          row.owner === 'Customer'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.owner}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900">{row.count}</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{share.toFixed(1)}%</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{row.cod}</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{row.paid}</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{row.zero}</td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                      {formatINRFull(row.gmv)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{fixHint}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Multivariate Risk Drivers + NDR Recovery Funnel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Logistic Regression Odds Ratios (6 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  2. Independent Risk Multipliers (Logistic Model)
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Controlled ceteris paribus across {meta.logistic_model.n_closed.toLocaleString('en-IN')} closed orders (ROC-AUC ={' '}
                {meta.logistic_model.auc.toFixed(3)}). Values &gt; 1.0x raise RTO odds.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {lrFactors
              .filter((f) => Math.abs(f.z_stat) >= 1.5 || f.odds_ratio >= 1.2 || f.odds_ratio <= 0.75)
              .slice(0, 14)
              .map((f) => {
                const isRisk = f.odds_ratio >= 1.0;
                const widthPct = Math.min(100, (f.odds_ratio / maxOr) * 100);
                const cleanName = f.feature
                  .replace('Pay_Segment=', 'Pay: ')
                  .replace('Source_clean=SUGARFIT_', 'Source: ')
                  .replace('Courier_grp=', 'Courier: ')
                  .replace('Pickup City=', 'WH: ')
                  .replace('SKU_Group=', 'SKU: ')
                  .replace('Prior_RTO=1', 'Customer Has Prior RTO')
                  .replace('edd_breach=Breached', 'EDD Breached')
                  .replace('EDD_Breach=Breached', 'EDD Breached');
                return (
                  <div key={f.feature} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-800" title={f.feature}>
                        {cleanName}
                      </span>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          f.odds_ratio >= 2
                            ? 'text-rose-700'
                            : isRisk
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {f.odds_ratio.toFixed(2)}x{' '}
                        <span className="font-normal text-slate-400">
                          (n={f.support_n.toLocaleString('en-IN')}, z={f.z_stat.toFixed(1)})
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${Math.max(4, widthPct)}%` }}
                        className={`h-full rounded-full ${
                          f.odds_ratio >= 2
                            ? 'bg-rose-600'
                            : isRisk
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
            <strong>Baselines (1.00x):</strong> PrePaid Paid, Shopify AF, DelhiveryENT, Thane WH, Zone A, Capsules, Clean User, On-Time EDD. Notice{' '}
            <strong>App PrePaid (1.78x)</strong> is higher than Shopify PrePaid (1.00x) once COD is controlled!
          </div>
        </div>

        {/* NDR Recovery Funnel (6 cols) */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-sm font-bold text-slate-900">
                  3. NDR Recovery Funnel ({ndrFunnel.totalNdr.toLocaleString('en-IN')} Orders Hit NDR 1)
                </h2>
                <p className="text-xs text-slate-500">
                  Save Rate = Delivered / (Delivered + RTO). Once Customer Refuses, NDR rescues only 3.2%!
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {ndrFunnel.byCat.slice(0, 6).map((c) => (
                <div
                  key={c.key}
                  className="flex flex-col gap-1 rounded-lg border border-slate-100 p-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800">{c.key}</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {c.saveRate.toFixed(1)}% saved{' '}
                      <span className="font-normal text-slate-500">
                        ({c.delivered} del / {c.rto} rto)
                      </span>
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${c.saveRate}%` }}
                      className="bg-emerald-500"
                    />
                    <div
                      style={{ width: `${100 - c.saveRate}%` }}
                      className="bg-rose-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* NDR Depth Cliff */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              The NDR 3 Save-Rate Cliff (Act Before Attempt 3!)
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {ndrFunnel.byDepth.map((d) => (
                <div
                  key={d.depth}
                  className={`flex flex-col gap-0.5 rounded-lg border p-2.5 ${
                    d.depth === 3
                      ? 'border-rose-200 bg-rose-50/60'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-slate-600">
                    {d.depth} NDR Attempt{d.depth > 1 ? 's' : ''}
                  </span>
                  <span
                    className={`text-lg font-bold tabular-nums ${
                      d.depth === 3 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {d.saveRate.toFixed(1)}% saved
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {d.delivered} del · {d.rto} rto
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Repeat-RTO Death Loop + Transit/EDD SLA + OTP Caveat */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Repeat Customer Sequence & Offenders (7 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <Repeat className="h-4 w-4 text-rose-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  4. The Repeat-RTO Death Loop ({globalPriorRtoCount} Prior-RTO Repeat Orders Bounced)
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Global: {meta.repeat_summary.repeat_rto_users_ge2} users (&ge;2 RTOs, 1.5% of customer base) generated{' '}
                {meta.repeat_summary.repeat_rto_rtos_ge2} RTOs (38.7% of all RTOs). Orders immediately after an RTO hit 32.7% RTO within ~8.8 days.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {sequenceStats.map((s) => (
              <div
                key={s.label}
                className={`flex flex-col gap-1 rounded-lg border p-3 ${
                  s.rtoPct >= 15
                    ? 'border-rose-200 bg-rose-50/50'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <span className="text-xs font-semibold text-slate-700">{s.label}</span>
                <span
                  className={`text-xl font-bold tabular-nums ${
                    s.rtoPct >= 15 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {s.rtoPct.toFixed(2)}% RTO
                </span>
                <span className="text-[11px] text-slate-600 tabular-nums">
                  {s.rto} RTO / {s.orders.toLocaleString('en-IN')} orders
                </span>
                <span className="text-[11px] text-slate-500">{s.note}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Top Repeat-RTO Masked Users (Global Cohort)
            </h3>
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2">Masked User</th>
                    <th className="px-2.5 py-2 text-right">Orders</th>
                    <th className="px-2.5 py-2 text-right">RTOs</th>
                    <th className="px-2.5 py-2 text-right">COD</th>
                    <th className="px-2.5 py-2 text-right">₹0</th>
                    <th className="px-2.5 py-2 text-right">RTO GMV</th>
                    <th className="px-2.5 py-2">Primary Source</th>
                    <th className="px-2.5 py-2">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {meta.repeat_summary.top_repeat_users.slice(0, 12).map((u) => (
                    <tr key={u.user_masked} className="hover:bg-slate-50">
                      <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-800">
                        {u.user_masked}
                      </td>
                      <td className="px-2.5 py-1.5 text-right">{u.orders}</td>
                      <td className="px-2.5 py-1.5 text-right font-bold text-rose-700">{u.rto}</td>
                      <td className="px-2.5 py-1.5 text-right">{u.cod}</td>
                      <td className="px-2.5 py-1.5 text-right">{u.zero_val}</td>
                      <td className="px-2.5 py-1.5 text-right">{formatINRFull(u.payable_rto)}</td>
                      <td className="px-2.5 py-1.5 text-slate-600">
                        {u.top_source.replace('SUGARFIT_', '')}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-600">{u.top_state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Transit Delay, EDD Breach & OTP Data Integrity Caveat (5 cols) */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">
                5. Transit Delay &amp; EDD Breach Impact
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.5 rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5">
                <span className="text-[11px] font-medium text-emerald-800">On-Time First OFD</span>
                <span className="text-lg font-bold text-slate-900 tabular-nums">
                  {eddSplit.onTime.pct.toFixed(2)}% RTO
                </span>
                <span className="text-[11px] text-slate-600 tabular-nums">
                  {eddSplit.onTime.rto} / {eddSplit.onTime.n.toLocaleString('en-IN')} orders
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                <span className="text-[11px] font-medium text-rose-800">EDD Breached at First OFD</span>
                <span className="text-lg font-bold text-rose-800 tabular-nums">
                  {eddSplit.breached.pct.toFixed(2)}% RTO
                </span>
                <span className="text-[11px] text-slate-600 tabular-nums">
                  {eddSplit.breached.rto} / {eddSplit.breached.n.toLocaleString('en-IN')} orders
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Note: {eddSplit.noOfd.n.toLocaleString('en-IN')} orders lack First OFD or EDD ({eddSplit.noOfd.rto} silent/early RTOs).
            </p>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-700">
                RTO % by Transit Duration (Pickedup &rarr; First OFD)
              </span>
              {slaBuckets.map((b) => (
                <div key={b.label} className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="w-16 shrink-0 text-slate-600">{b.label}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${Math.min(100, b.rtoPct * 3.5)}%` }}
                      className={`h-full rounded-full ${
                        b.rtoPct >= 10 ? 'bg-rose-600' : b.rtoPct >= 6.5 ? 'bg-amber-500' : 'bg-indigo-500'
                      }`}
                    />
                  </div>
                  <span className="w-28 shrink-0 text-right font-semibold text-slate-800">
                    {b.rtoPct.toFixed(1)}% ({b.rto}/{b.orders})
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Transparent Data Integrity Callout */}
          <div className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <div className="flex flex-col gap-0.5">
              <span className="font-bold">Data Integrity Note: OTP Check = YES (403 orders)</span>
              <span className="text-[11px] leading-relaxed text-sky-900">
                While OTP Check = YES shows 0 RTOs (169 Delivered, 234 In-Flight), all 403 orders were created Nov 23–30, 2026 (58% still In-Flight). Do NOT extrapolate 0% RTO until these cohorts mature past Dec 10; instead track OTP Delivery Friction (11 RTOs, 84.5% save rate in NDR).
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
