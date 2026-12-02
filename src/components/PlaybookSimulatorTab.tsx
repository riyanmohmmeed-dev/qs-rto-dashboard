import React, { useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Target, Wrench } from 'lucide-react';
import type { LeverConfig, OrderRecord } from '../types';
import {
  DEFAULT_LEVERS,
  formatINR,
  formatINRFull,
  simulateWaterfall,
} from '../lib/analytics';
import { KpiCard } from './KpiCard';

interface PlaybookSimulatorTabProps {
  orders: OrderRecord[];
}

export const PlaybookSimulatorTab: React.FC<PlaybookSimulatorTabProps> = ({ orders }) => {
  const [levers, setLevers] = useState<LeverConfig[]>(DEFAULT_LEVERS);
  const [freightPerRto, setFreightPerRto] = useState<number>(120);

  const sim = useMemo(
    () => simulateWaterfall(orders, levers, freightPerRto),
    [orders, levers, freightPerRto]
  );

  const applyPreset = (mode: 'baseline' | 'conservative' | 'stretch') => {
    setLevers((prev) =>
      prev.map((l) => ({
        ...l,
        capturePct:
          mode === 'baseline'
            ? 0
            : mode === 'conservative'
              ? l.conservativePct
              : l.stretchPct,
      }))
    );
  };

  const updateLeverCapture = (code: string, pct: number) => {
    setLevers((prev) =>
      prev.map((l) => (l.code === code ? { ...l, capturePct: pct } : l))
    );
  };

  // Waterfall bar geometry (SVG)
  const maxBar = Math.max(10, sim.baselineRtos);
  const chartW = 860;
  const chartH = 230;
  const padL = 42;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const wfCols = useMemo(() => {
    const items: Array<{
      label: string;
      start: number;
      end: number;
      type: 'base' | 'cut' | 'final';
      delta: number;
    }> = [
      {
        label: 'Baseline',
        start: 0,
        end: sim.baselineRtos,
        type: 'base',
        delta: sim.baselineRtos,
      },
    ];
    let cur = sim.baselineRtos;
    for (const s of sim.steps) {
      const next = Math.max(0, cur - s.savedRtos);
      items.push({
        label: s.lever.code,
        start: next,
        end: cur,
        type: 'cut',
        delta: -s.savedRtos,
      });
      cur = next;
    }
    items.push({
      label: 'Projected',
      start: 0,
      end: sim.projectedRtos,
      type: 'final',
      delta: sim.projectedRtos,
    });
    return items;
  }, [sim]);

  return (
    <div className="flex flex-col gap-5">
      {/* Simulator Controls & Presets */}
      <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Non-Overlapping Waterfall RTO Reduction Simulator (Zero Double-Counting)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Each RTO order in the filtered scope is attributed to its FIRST actionable lever (L1 &rarr; L6 &rarr; Residual) so savings never double-count.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset('baseline')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              0% (Baseline)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('conservative')}
              className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Conservative Plan
            </button>
            <button
              type="button"
              onClick={() => applyPreset('stretch')}
              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Stretch Plan
            </button>
          </div>
        </div>

        {/* Editable Freight Cost Assumption */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-slate-800">
              Editable Assumption: Forward + Reverse Freight &amp; Handling Cost per RTO (₹)
            </span>
            <span className="text-[11px] text-slate-500">
              Shipping cost is not stored inside QS dump; adjust this slider to match your actual forward + RTO courier charge + packaging burn (set ₹0 to view pure GMV only).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={400}
              step={10}
              value={freightPerRto}
              onChange={(e) => setFreightPerRto(Number(e.target.value))}
              className="w-36 accent-indigo-600"
            />
            <span className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-right font-bold text-slate-900 tabular-nums">
              ₹{freightPerRto}
            </span>
          </div>
        </div>
      </div>

      {/* Projected KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Current -> Projected RTOs"
          value={`${sim.baselineRtos} -> ${sim.projectedRtos}`}
          badge={`-${sim.totalSavedRtos} saved`}
          subline={`Reduction of ${
            sim.baselineRtos ? ((sim.totalSavedRtos / sim.baselineRtos) * 100).toFixed(1) : '0.0'
          }% in total RTO volume`}
          tone="emerald"
        />
        <KpiCard
          label="Projected RTO Rate"
          value={`${sim.projectedRtoRate.toFixed(2)}%`}
          badge={`from ${sim.baselineRtoRate.toFixed(2)}%`}
          subline={`Down ${(sim.baselineRtoRate - sim.projectedRtoRate).toFixed(2)} percentage points across ${sim.baselineTotalOrders.toLocaleString('en-IN')} orders`}
          tone="indigo"
        />
        <KpiCard
          label="Verified Payable GMV Protected"
          value={formatINR(sim.totalSavedGmv)}
          badge="Exact Sheet GMV"
          subline={`${formatINRFull(sim.totalSavedGmv)} across 90-day filtered scope`}
          tone="emerald"
        />
        <KpiCard
          label="Est. Freight Burn Saved"
          value={formatINR(sim.totalSavedFreight)}
          badge={`@ ₹${freightPerRto}/RTO`}
          subline={`Combined GMV + Freight value: ${formatINR(sim.totalEconomicBenefit)}`}
          tone="neutral"
        />
      </div>

      {/* SVG Waterfall + Interactive Lever Sliders */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Waterfall Chart (7 cols) */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">
            Step-by-Step RTO Waterfall Bridge
          </h3>
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-60 w-full min-w-[520px]">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                const val = Math.round(maxBar * t);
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
                      {val}
                    </text>
                  </g>
                );
              })}

              {wfCols.map((col, idx) => {
                const step = plotW / wfCols.length;
                const barW = Math.min(54, step * 0.65);
                const x = padL + idx * step + (step - barW) / 2;
                const yTop = padT + plotH * (1 - col.end / maxBar);
                const yBot = padT + plotH * (1 - col.start / maxBar);
                const h = Math.max(2, yBot - yTop);
                const fill =
                  col.type === 'base'
                    ? '#e11d48'
                    : col.type === 'final'
                      ? '#059669'
                      : '#4f46e5';
                return (
                  <g key={col.label}>
                    <rect x={x} y={yTop} width={barW} height={h} rx={4} fill={fill} />
                    <text
                      x={x + barW / 2}
                      y={Math.max(12, yTop - 5)}
                      textAnchor="middle"
                      className="fill-slate-800 text-[10px] font-bold tabular-nums"
                    >
                      {col.delta > 0 && col.type === 'cut' ? `-${col.delta}` : col.delta}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={chartH - 18}
                      textAnchor="middle"
                      className="fill-slate-600 text-[10px] font-semibold"
                    >
                      {col.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" /> Current RTO Baseline
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" /> Incremental Lever Reduction
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Projected Post-Intervention RTOs
            </span>
          </div>
        </div>

        {/* Lever Sliders (5 cols) */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Adjust Capture % per Lever
            </h3>
          </div>
          <div className="flex flex-col gap-2.5">
            {sim.steps.map((s) => (
              <div
                key={s.lever.code}
                className="flex flex-col gap-1 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    <span className="mr-1.5 rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-800">
                      {s.lever.code}
                    </span>
                    {s.lever.title}
                  </span>
                  <span className="shrink-0 font-bold text-emerald-700 tabular-nums">
                    -{s.savedRtos} / {s.bucketRtos}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={95}
                    step={5}
                    value={s.lever.capturePct}
                    onChange={(e) => updateLeverCapture(s.lever.code, Number(e.target.value))}
                    className="flex-1 accent-indigo-600"
                  />
                  <span className="w-11 text-right text-xs font-bold text-slate-700 tabular-nums">
                    {s.lever.capturePct}%
                  </span>
                  <span className="w-20 text-right text-[11px] text-slate-500 tabular-nums">
                    {formatINR(s.savedGmv)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detailed Execution Playbooks */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1.5">
          <Wrench className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Prioritized Execution Playbook: How to Solve Customer &amp; Ops RTO
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {sim.steps.map((s) => (
            <div
              key={s.lever.code}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        s.lever.priority === 'P0'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {s.lever.priority} · {s.lever.timeframe}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {s.lever.owner}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 tabular-nums">
                    Pool: {s.bucketRtos} RTOs &rarr; Est. -{s.savedRtos} ({formatINR(s.savedGmv)})
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900">
                  {s.lever.code}: {s.lever.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  {s.lever.description}
                </p>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-2.5">
                {s.lever.executionSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
