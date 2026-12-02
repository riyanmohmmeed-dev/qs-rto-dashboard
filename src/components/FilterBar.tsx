import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { FilterState } from '../types';
import { DEFAULT_FILTERS } from '../lib/analytics';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  options: {
    sources: string[];
    couriers: string[];
    pickupCities: string[];
    zones: string[];
    states: string[];
  };
  filteredCount: number;
  totalCount: number;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  onChange,
  options,
  filteredCount,
  totalCount,
}) => {
  const isModified = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  const setPreset = (dateFrom: string, dateTo: string) => {
    onChange({ ...filters, dateFrom, dateTo });
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
            Cross-Filter Scope
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
            Showing {filteredCount.toLocaleString('en-IN')} / {totalCount.toLocaleString('en-IN')} orders
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreset('2026-09-01', '2026-11-30')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filters.dateFrom === '2026-09-01' && filters.dateTo === '2026-11-30'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All 92 Days
          </button>
          <button
            type="button"
            onClick={() => setPreset('2026-09-01', '2026-09-30')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filters.dateFrom === '2026-09-01' && filters.dateTo === '2026-09-30'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Sep
          </button>
          <button
            type="button"
            onClick={() => setPreset('2026-10-01', '2026-10-31')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filters.dateFrom === '2026-10-01' && filters.dateTo === '2026-10-31'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Oct (Spike)
          </button>
          <button
            type="button"
            onClick={() => setPreset('2026-11-01', '2026-11-30')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filters.dateFrom === '2026-11-01' && filters.dateTo === '2026-11-30'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Nov
          </button>
          <button
            type="button"
            onClick={() => setPreset('2026-10-09', '2026-10-09')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filters.dateFrom === '2026-10-09' && filters.dateTo === '2026-10-09'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            Oct 9 Peak
          </button>
          {isModified ? (
            <button
              type="button"
              onClick={() => onChange(DEFAULT_FILTERS)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Pay Segment</label>
          <select
            value={filters.paySeg}
            onChange={(e) => onChange({ ...filters, paySeg: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Pay Modes</option>
            <option value="COD">COD</option>
            <option value="PrePaid_Paid">PrePaid (&gt;₹0)</option>
            <option value="PrePaid_ZeroVal">PrePaid (₹0 Program)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Source (OMS)</label>
          <select
            value={filters.source}
            onChange={(e) => onChange({ ...filters, source: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Sources</option>
            {options.sources.map((s) => (
              <option key={s} value={s}>
                {s.replace('SUGARFIT_', '')}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Warehouse</label>
          <select
            value={filters.pickupCity}
            onChange={(e) => onChange({ ...filters, pickupCity: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Warehouses</option>
            {options.pickupCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Courier</label>
          <select
            value={filters.courier}
            onChange={(e) => onChange({ ...filters, courier: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Couriers</option>
            {options.couriers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Billing Zone</label>
          <select
            value={filters.zone}
            onChange={(e) => onChange({ ...filters, zone: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Zones</option>
            {options.zones.map((z) => (
              <option key={z} value={z}>
                Zone {z}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">State</label>
          <select
            value={filters.state}
            onChange={(e) => onChange({ ...filters, state: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All States</option>
            {options.states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Customer History</label>
          <select
            value={filters.priorRtoOnly}
            onChange={(e) =>
              onChange({ ...filters, priorRtoOnly: e.target.value as FilterState['priorRtoOnly'] })
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Customers</option>
            <option value="PRIOR_RTO">Prior-RTO Users (28.1%)</option>
            <option value="CLEAN">No Prior RTO</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-slate-500">Outcome</label>
          <select
            value={filters.outcome}
            onChange={(e) => onChange({ ...filters, outcome: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">All Outcomes</option>
            <option value="Delivered">Delivered</option>
            <option value="RTO">RTO / RTOIN</option>
            <option value="In-Flight">In-Flight</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Lost/Damaged">Lost / Damaged</option>
          </select>
        </div>
      </div>
    </div>
  );
};
