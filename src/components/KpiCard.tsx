import React from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  subline: string;
  badge?: string;
  tone?: 'neutral' | 'emerald' | 'rose' | 'amber' | 'indigo';
  icon?: React.ReactNode;
}

const TONE_MAP = {
  neutral: 'border-slate-200 bg-white',
  emerald: 'border-emerald-200 bg-emerald-50/40',
  rose: 'border-rose-200 bg-rose-50/40',
  amber: 'border-amber-200 bg-amber-50/40',
  indigo: 'border-indigo-200 bg-indigo-50/40',
};

const BADGE_MAP = {
  neutral: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-100 text-emerald-800',
  rose: 'bg-rose-100 text-rose-800',
  amber: 'bg-amber-100 text-amber-800',
  indigo: 'bg-indigo-100 text-indigo-800',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subline,
  badge,
  tone = 'neutral',
  icon,
}) => {
  return (
    <div
      className={`flex flex-col justify-between gap-2 rounded-xl border p-4 shadow-xs transition-colors ${TONE_MAP[tone]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        {icon ? <span className="text-slate-400">{icon}</span> : null}
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {value}
        </span>
        {badge ? (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${BADGE_MAP[tone]}`}
          >
            {badge}
          </span>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-slate-600 tabular-nums">{subline}</p>
    </div>
  );
};
