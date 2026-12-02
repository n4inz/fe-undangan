'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('id-ID');
const compactNumber = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
const dateLong = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const dateDay = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateMonth = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });

const categoryStyles = {
  wedding: { name: 'Wedding', color: '#3265ef', badge: 'bg-blue-50 text-blue-800' },
  aqiqahKhitan: { name: 'Aqiqah / Khitan', color: '#22b75e', badge: 'bg-emerald-50 text-emerald-800' },
};

const panel = 'min-w-0 rounded-xl border border-slate-200 bg-white p-4';
const heading = 'text-lg font-semibold tracking-tight';
const tableHead = 'py-2.5 pl-4 pr-2 text-left font-semibold';
const numericHead = 'whitespace-nowrap px-4 py-2.5 text-right font-semibold';
const tableCell = 'whitespace-nowrap py-2.5 pl-4 pr-2';
const numericCell = 'whitespace-nowrap px-4 py-2.5 text-right tabular-nums';
const pageSize = 12;

export const formatRupiah = (value) => rupiah.format(value);
export const formatNumber = (value, options) => (options ? new Intl.NumberFormat('id-ID', options) : number).format(value);

function formatDateRange(start, end) {
  const format = (date) => dateLong.format(new Date(`${date}T00:00:00Z`));
  return start === end ? format(start) : `${format(start)} – ${format(end)}`;
}

function ChartEmpty({ children }) {
  return <p className="grid min-h-52 place-items-center px-4 text-center text-sm text-slate-500">{children}</p>;
}

export function RevenueCharts({ data, start, end, includeExpenses }) {
  const { summary, categories, periods, granularity } = data;
  const hasTrend = periods.some(({ revenue, expenses }) => revenue !== 0 || (includeExpenses && expenses !== 0));
  const distribution = categories.map((category) => ({ ...category, ...categoryStyles[category.id] }));
  const timeLabel = formatDateRange(start, end);

  return (
    <div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <section className={panel} aria-labelledby="revenue-trend">
        <h2 id="revenue-trend" className={heading}>{includeExpenses ? 'Tren Pendapatan dan Pengeluaran' : 'Tren Pendapatan'}</h2>
        <p className="mt-0.5 text-sm text-slate-600">{timeLabel}</p>
        {hasTrend ? (
          <div className="mt-3 h-56 min-w-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periods} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#e9eef5" />
                <XAxis dataKey="start" tickLine={false} axisLine={false} tickMargin={6} minTickGap={15} tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(date) => (granularity === 'month' ? dateMonth : dateDay).format(new Date(`${date}T00:00:00Z`))} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={47} tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={(value) => compactNumber.format(value)} />
                <Tooltip
                  formatter={(value) => formatRupiah(value)}
                  labelFormatter={(date, payload) => formatDateRange(date, payload[0]?.payload.end ?? date)}
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: 8, borderColor: '#e2e8f0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" name="Pendapatan" fill="#159783" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                {includeExpenses && <Bar dataKey="expenses" name="Pengeluaran" fill="#e77e36" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />}
                <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 12 }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <ChartEmpty>Belum ada {includeExpenses ? 'pendapatan atau pengeluaran' : 'pendapatan'} pada periode ini.</ChartEmpty>}
      </section>

      <section className={panel} aria-labelledby="revenue-distribution">
        <h2 id="revenue-distribution" className={heading}>Distribusi Pendapatan</h2>
        <p className="mt-0.5 text-sm text-slate-600">{timeLabel}</p>
        {summary.revenue > 0 ? (
          <div className="mt-3 flex min-h-56 flex-wrap items-center justify-center gap-3">
            <div className="relative h-[174px] w-[174px] shrink-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution} dataKey="revenue" nameKey="name" innerRadius={53} outerRadius={83} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
                    {distribution.map(({ id, color }) => <Cell key={id} fill={color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[12px] font-bold tabular-nums">{formatRupiah(summary.revenue)}</span>
                <span className="text-xs text-slate-500">Total</span>
              </div>
            </div>
            <ul className="space-y-3 text-sm">
              {distribution.map(({ id, name, color, revenue }) => (
                <li key={id} className="flex gap-2">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} aria-hidden="true" />
                  <div>
                    <div className="font-medium">{name}</div>
                    <div className="flex flex-wrap gap-x-2 text-xs tabular-nums text-slate-600">
                      <span>{formatRupiah(revenue)}</span><span>{percent.format(revenue / summary.revenue)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : <ChartEmpty>Belum ada pendapatan untuk dibagi per kategori.</ChartEmpty>}
      </section>
    </div>
  );
}

export function RevenueBreakdown({ data, includeExpenses, view, onViewChange }) {
  const [page, setPage] = useState(0);
  const showingUsers = view === 'customer';
  const periods = data.periods.map((period) => ({
    ...period,
    categories: period.categories.filter(({ transactions, revenue }) => transactions || revenue),
  })).filter(({ categories, expenses }) => categories.length || (includeExpenses && expenses));
  const rowCount = showingUsers ? data.users.length : periods.length;
  const pageCount = Math.ceil(rowCount / pageSize);
  const pagedRows = (showingUsers ? data.users : periods).slice(page * pageSize, (page + 1) * pageSize);

  return (
    <section className={panel} aria-labelledby="revenue-detail">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="revenue-detail" className={heading}>Rincian Pendapatan</h2>
        <div className="flex gap-1" role="group" aria-label="Rincian menurut">
          {[['period', 'Per Periode'], ['customer', 'Per Customer']].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => { onViewChange(value); setPage(0); }}
              className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-700">
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200" tabIndex={0} role="region" aria-label="Tabel rincian pendapatan">
        <table className="w-full text-sm">
          <caption className="sr-only">{showingUsers ? 'Pendapatan per customer' : 'Rincian per periode'}</caption>
          <thead className="bg-slate-100 text-slate-800">
            <tr>
              <th scope="col" className={tableHead}>{showingUsers ? 'Customer' : 'Tanggal'}</th>
              {!showingUsers && <th scope="col" className={tableHead}>Kategori</th>}
              <th scope="col" className={numericHead}>Jumlah Transaksi</th>
              <th scope="col" className={numericHead}>Pendapatan</th>
              {!showingUsers && includeExpenses && <th scope="col" className={numericHead}>Pengeluaran</th>}
            </tr>
          </thead>
          <tbody>
            {pagedRows.length === 0 && (
              <tr><td colSpan={showingUsers ? 3 : includeExpenses ? 5 : 4} className="px-4 py-7 text-center text-sm text-slate-500">Belum ada rincian untuk periode ini.</td></tr>
            )}
            {showingUsers ? pagedRows.map(({ id, name, transactions, revenue }) => (
              <tr key={id ?? 'unassigned'} className="border-t border-slate-100">
                <th scope="row" className={`${tableCell} text-left font-medium`}>{name || (id == null ? 'Tanpa akun customer' : `Customer #${id}`)}</th>
                <td className={numericCell}>{formatNumber(transactions)}</td>
                <td className={numericCell}>{formatRupiah(revenue)}</td>
              </tr>
            )) : pagedRows.flatMap(({ start, end, categories, expenses }) => {
              const rows = categories.length ? categories : [{ id: 'expenses', transactions: 0, revenue: 0 }];

              return rows.map(({ id, transactions, revenue }, index) => (
                <tr key={`${start}-${id}`} className="border-t border-slate-100">
                  {index === 0 && <td rowSpan={rows.length} className={`${tableCell} align-top`}>{formatDateRange(start, end)}</td>}
                  <td className={tableCell}>
                    {categoryStyles[id] ? (
                      <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${categoryStyles[id].badge}`}>{categoryStyles[id].name}</span>
                    ) : '—'}
                  </td>
                  <td className={numericCell}>{formatNumber(transactions)}</td>
                  <td className={numericCell}>{formatRupiah(revenue)}</td>
                  {index === 0 && includeExpenses && <td rowSpan={rows.length} className={`${numericCell} align-top`}>{formatRupiah(expenses)}</td>}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-xs text-slate-600">
          <span>Halaman {formatNumber(page + 1)} dari {formatNumber(pageCount)}</span>
          <button type="button" aria-label="Halaman sebelumnya" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-35"><ChevronLeft size={15} aria-hidden="true" /></button>
          <button type="button" aria-label="Halaman berikutnya" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)} className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-35"><ChevronRight size={15} aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}
