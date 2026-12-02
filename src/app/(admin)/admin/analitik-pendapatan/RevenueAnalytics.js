'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, ClipboardCheck, Database, Filter, Wallet } from 'lucide-react';
import { RevenueBreakdown, RevenueCharts, formatNumber, formatRupiah } from './RevenueReport';

const presets = [
  { label: 'Hari Ini', days: 1 },
  { label: '7 Hari', days: 7 },
  { label: '30 Hari', days: 30 },
  { label: 'Bulan Ini' },
];

const summaryMetrics = [
  { key: 'revenue', label: 'Total Pendapatan', icon: Database, color: 'bg-emerald-50 text-emerald-700' },
  { key: 'transactions', label: 'Transaksi', icon: ClipboardCheck, color: 'bg-blue-50 text-blue-700' },
  { key: 'dailyAverage', label: 'Rata-rata Harian', icon: CalendarDays, color: 'bg-violet-50 text-violet-700' },
  { key: 'expenses', label: 'Total Pengeluaran', icon: Wallet, color: 'bg-orange-50 text-orange-700' },
  { key: 'netRevenue', label: 'Pendapatan Bersih', icon: BarChart3, color: 'bg-teal-50 text-teal-700' },
];

function presetDates(today, days) {
  if (!days) return { start: `${today.slice(0, 7)}-01`, end: today };

  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { start: start.toISOString().slice(0, 10), end: today };
}

function SummaryCards({ summary, previous, includeExpenses }) {
  const metrics = includeExpenses ? summaryMetrics : summaryMetrics.slice(0, 3);

  return (
    <section aria-label="Ringkasan keuangan" className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
      {metrics.map(({ key, label, icon: Icon, color }) => {
        const amount = summary?.[key];
        const earlier = previous?.[key];
        const change = earlier ? (amount - earlier) / Math.abs(earlier) * 100 : null;
        const ChangeIcon = change > 0 ? ArrowUpRight : ArrowDownRight;

        return (
          <div key={key} className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
            <span className={`rounded-lg p-2 ${color}`}><Icon size={19} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h2 className="text-xs font-medium text-slate-700 sm:text-sm">{label}</h2>
              {summary ? (
                <>
                  <p className={`mt-0.5 break-words text-lg font-bold tabular-nums sm:text-xl ${amount < 0 || key === 'expenses' ? 'text-orange-700' : key === 'transactions' ? 'text-slate-900' : 'text-emerald-700'}`}>
                    {key === 'transactions' ? formatNumber(amount) : formatRupiah(amount)}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-slate-500">
                    {change === null ? 'Belum ada pembanding' : (
                      <>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-slate-700">
                          {change !== 0 && <ChangeIcon size={13} aria-hidden="true" />}
                          {change > 0 ? '+' : ''}{formatNumber(change, { maximumFractionDigits: 1 })}%
                        </span>
                        <span>dari periode sebelumnya</span>
                      </>
                    )}
                  </p>
                </>
              ) : <div aria-hidden="true" className="mt-2 h-6 w-24 animate-pulse rounded bg-slate-100" />}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export default function RevenueAnalytics({ today }) {
  const [dates, setDates] = useState(() => presetDates(today));
  const [activePreset, setActivePreset] = useState('Bulan Ini');
  const [query, setQuery] = useState(() => ({ ...presetDates(today), includeExpenses: false }));
  const [result, setResult] = useState(null);
  const [formError, setFormError] = useState('');
  const [breakdownView, setBreakdownView] = useState('period');
  const response = result?.query === query ? result : null;
  const includeExpenses = query.includeExpenses;

  useEffect(() => {
    const request = new AbortController();

    axios.get(`${process.env.NEXT_PUBLIC_API_URL}/analytics/revenue`, {
      params: query,
      withCredentials: true,
      signal: request.signal,
    }).then(({ data }) => {
      if (!request.signal.aborted) setResult({ query, data });
    }).catch((error) => {
      if (request.signal.aborted) return;

      const message = error.response?.status === 400
        ? error.response.data?.error
        : null;
      setResult({ query, error: message || 'Laporan gagal dimuat. Silakan coba lagi.' });
    });

    return () => request.abort();
  }, [query]);

  function changeDate(event) {
    const { name, value } = event.target;
    setDates((current) => ({ ...current, [name]: value }));
    setActivePreset('');
    setFormError('');
  }

  function applyDates(event) {
    event.preventDefault();
    if (dates.start > dates.end) {
      setFormError('Tanggal akhir harus sama dengan atau setelah tanggal mulai.');
      return;
    }

    setFormError('');
    setQuery((current) => ({ ...current, ...dates }));
  }

  return (
    <main lang="id" className="mx-auto max-w-[1680px] space-y-4 px-4 py-5 text-slate-900 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analitik Pendapatan</h1>
          <p className="mt-1 text-sm text-slate-600">Laporan pembayaran Wedding dan Aqiqah / Khitan.</p>
        </div>
        <fieldset className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          <legend className="sr-only">Mode tampilan</legend>
          {[false, true].map((withExpenses) => (
            <label key={String(withExpenses)} className="cursor-pointer">
              <input
                type="radio"
                name="report-mode"
                className="peer sr-only"
                checked={includeExpenses === withExpenses}
                onChange={() => setQuery((current) => ({ ...current, includeExpenses: withExpenses }))}
              />
              <span className="block rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-blue-700 peer-checked:bg-white peer-checked:text-blue-700 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 sm:text-sm">
                {withExpenses ? 'Pendapatan + Pengeluaran' : 'Pendapatan'}
              </span>
            </label>
          ))}
        </fieldset>
      </header>

      <form onSubmit={applyDates} className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid items-end gap-x-4 gap-y-3 sm:grid-cols-2 min-[1400px]:grid-cols-[1fr_1fr_auto_auto]">
          {[['start', 'Tanggal Mulai'], ['end', 'Tanggal Akhir']].map(([name, label]) => (
            <label key={name} className="grid min-w-0 gap-1 text-sm font-medium">
              {label}
              <input
                type="date"
                name={name}
                value={dates[name]}
                onChange={changeDate}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? 'date-error' : undefined}
                required
                className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rentang tanggal cepat">
            {presets.map(({ label, days }) => (
              <button
                key={label}
                type="button"
                aria-pressed={activePreset === label}
                onClick={() => {
                  setDates(presetDates(today, days));
                  setActivePreset(label);
                  setFormError('');
                }}
                className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold whitespace-nowrap hover:bg-slate-100 aria-pressed:border-blue-300 aria-pressed:bg-blue-50 aria-pressed:text-blue-700"
              >
                {label}
              </button>
            ))}
          </div>
          <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 justify-self-start rounded-lg bg-blue-600 px-3.5 text-sm font-semibold text-white whitespace-nowrap hover:bg-blue-700 sm:justify-self-end">
            <Filter size={16} aria-hidden="true" /> Terapkan Filter
          </button>
        </div>
        {formError && <p id="date-error" role="alert" className="mt-2 text-sm text-red-700">{formError}</p>}
      </form>

      <div className="space-y-4" aria-busy={!response}>
        {!response && <p role="status" className="sr-only">Memuat laporan…</p>}
        {response?.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p role="alert">{response.error}</p>
            <button type="button" className="mt-2 font-semibold underline" onClick={() => setQuery((current) => ({ ...current }))}>
              Coba lagi
            </button>
          </div>
        ) : (
          <>
            <SummaryCards summary={response?.data.summary} previous={response?.data.previousSummary} includeExpenses={includeExpenses} />
            {response?.data && (
              <>
                <RevenueCharts data={response.data} start={query.start} end={query.end} includeExpenses={includeExpenses} />
                <RevenueBreakdown data={response.data} includeExpenses={includeExpenses} view={breakdownView} onViewChange={setBreakdownView} />
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
