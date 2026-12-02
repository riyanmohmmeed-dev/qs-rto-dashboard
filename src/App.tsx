import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  MapPin,
  ShieldCheck,
  Siren,
  Target,
} from 'lucide-react';
import type { FilterState, OrderRecord, RawPayload } from './types';
import {
  computeKpis,
  decodeOrders,
  DEFAULT_FILTERS,
  filterOrders,
} from './lib/analytics';
import { FilterBar } from './components/FilterBar';
import { OverviewTab } from './components/OverviewTab';
import { CustomerRtoTab } from './components/CustomerRtoTab';
import { LogisticsGeoTab } from './components/LogisticsGeoTab';
import { PlaybookSimulatorTab } from './components/PlaybookSimulatorTab';
import { RescueExplorerTab } from './components/RescueExplorerTab';

type TabId = 'overview' | 'customer' | 'logistics' | 'playbook' | 'rescue';

export function App() {
  const [payload, setPayload] = useState<RawPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  useEffect(() => {
    fetch('./data/qs_rto_data.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load dataset (${res.status})`);
        return res.json();
      })
      .then((data: RawPayload) => setPayload(data))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unknown load error');
      });
  }, []);

  const allOrders: OrderRecord[] = useMemo(
    () => (payload ? decodeOrders(payload) : []),
    [payload]
  );

  const filteredOrders = useMemo(
    () => filterOrders(allOrders, filters),
    [allOrders, filters]
  );

  const kpis = useMemo(() => computeKpis(filteredOrders), [filteredOrders]);

  const filterOptions = useMemo(() => {
    if (!payload) {
      return { sources: [], couriers: [], pickupCities: [], zones: [], states: [] };
    }
    return {
      sources: payload.dicts.sources.filter((s) => s !== 'Unknown'),
      couriers: payload.dicts.couriers,
      pickupCities: payload.dicts.pickupCities,
      zones: payload.dicts.zones,
      states: payload.dicts.states,
    };
  }, [payload]);

  const handleQuickFilter = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          Error loading dashboard dataset: {error}
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-600">
          Loading 17,077 QS orders &amp; 28,183 Xray OMS records...
        </p>
      </div>
    );
  }

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Delivery & RTO Pulse', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'customer', label: 'Why Customer RTO Happens', icon: <Activity className="h-4 w-4" /> },
    { id: 'logistics', label: 'Couriers, Geo & SKUs', icon: <MapPin className="h-4 w-4" /> },
    { id: 'playbook', label: 'Solve RTO Playbook & Simulator', icon: <Target className="h-4 w-4" /> },
    { id: 'rescue', label: 'Live Rescue & Orders', icon: <Siren className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  QS Delivery &amp; Customer RTO Intelligence Command Center
                </h1>
              </div>
              <p className="text-xs text-slate-500">
                Source: Copy of QS dump.xlsx (QS leap: 20,736 rows / 17,077 orders + Xray dump: 28,183 rows · Sep 1 – Nov 30, 2026)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                100% Reconciled · 17,076/17,077 Xray Joined
              </span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
        <FilterBar
          filters={filters}
          onChange={setFilters}
          options={filterOptions}
          filteredCount={filteredOrders.length}
          totalCount={allOrders.length}
        />

        {activeTab === 'overview' && (
          <OverviewTab
            orders={filteredOrders}
            kpis={kpis}
            meta={payload.meta}
            onNavigateTab={(tab) => setActiveTab(tab as TabId)}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'customer' && (
          <CustomerRtoTab
            orders={filteredOrders}
            allOrders={allOrders}
            meta={payload.meta}
          />
        )}

        {activeTab === 'logistics' && (
          <LogisticsGeoTab
            orders={filteredOrders}
            meta={payload.meta}
            onQuickFilter={handleQuickFilter}
          />
        )}

        {activeTab === 'playbook' && <PlaybookSimulatorTab orders={filteredOrders} />}

        {activeTab === 'rescue' && (
          <RescueExplorerTab orders={filteredOrders} allOrders={allOrders} />
        )}
      </main>
    </div>
  );
}

export default App;
