import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BarChart3, Table2 } from 'lucide-react';
import { db } from '@/lib/supabase';
import { addMonths, capitalize, dateKey, fmtKey, formatMoney, spToDate } from '@/lib/format';
import type { Appointment, FinanceEntry } from '@/lib/types';
import { unwrap } from './api';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';

/** Atendimento que entra nos ganhos: pago e realizado (ou confirmado). */
export function countsForRevenue(a: Pick<Appointment, 'status' | 'paid_cents'>): boolean {
  if (a.paid_cents == null || a.paid_cents < 0) return false;
  return a.status === 'concluido' || a.status === 'confirmado';
}

// Paleta validada (scripts/validate_palette.js da skill de dataviz): croma,
// separação para daltonismo e contraste ≥ 3:1 sobre o branco.
const SERIES = [
  { key: 'ganhos', label: 'Ganhos', color: '#9E4A60' },
  { key: 'gastos', label: 'Gastos', color: '#BF8A45' },
] as const;
type SeriesKey = (typeof SERIES)[number]['key'];

interface MonthRow {
  month: string; // yyyy-MM-01
  ganhos: number;
  gastos: number;
}

const MONTHS = 6;
const H = 220;
const M = { top: 14, right: 8, bottom: 30, left: 68 };
const BAR_MAX = 24;
const PAIR_GAP = 2;

const fullBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const compactBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

/** Escala "redonda" de 0 até o maior valor, com ~4 divisões. */
function niceTicks(maxCents: number): number[] {
  const max = Math.max(maxCents / 100, 1);
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100));
  return ticks;
}

/** Barra com 4px arredondados na ponta e reta na base. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function monthName(key: string, pattern = 'MMMM yyyy') {
  return capitalize(fmtKey(key, pattern));
}

function useTrendData(lastMonth: string) {
  const first = addMonths(lastMonth, -(MONTHS - 1));
  const end = addMonths(lastMonth, 1);
  const appts = useQuery({
    queryKey: ['appointments', 'trend', first, end],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrap(
        await db()
          .from('appointments')
          .select('status,paid_cents,starts_at')
          .gte('starts_at', spToDate(first).toISOString())
          .lt('starts_at', spToDate(end).toISOString()),
      ) as Pick<Appointment, 'status' | 'paid_cents' | 'starts_at'>[],
  });
  const entries = useQuery({
    queryKey: ['finance-entries', 'trend', first, end],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      unwrap(
        await db()
          .from('finance_entries')
          .select('category,amount_cents,entry_date')
          .gte('entry_date', first)
          .lt('entry_date', end)
          .limit(2000),
      ) as Pick<FinanceEntry, 'category' | 'amount_cents' | 'entry_date'>[],
  });

  const rows = useMemo<MonthRow[] | null>(() => {
    if (!appts.data || !entries.data) return null;
    const out: MonthRow[] = Array.from({ length: MONTHS }, (_, i) => ({ month: addMonths(first, i), ganhos: 0, gastos: 0 }));
    const at = (key: string) => out.find((r) => r.month.slice(0, 7) === key.slice(0, 7));
    for (const a of appts.data) {
      if (!countsForRevenue(a)) continue;
      const row = at(dateKey(a.starts_at));
      if (row) row.ganhos += a.paid_cents ?? 0;
    }
    for (const e of entries.data) {
      const row = at(e.entry_date);
      if (!row) continue;
      if (e.category === 'extra') row.ganhos += e.amount_cents;
      if (e.category === 'gasto' || e.category === 'anuncio') row.gastos += e.amount_cents;
    }
    return out;
  }, [appts.data, entries.data, first]);

  return {
    rows,
    loading: appts.isLoading || entries.isLoading,
    refreshing: appts.isPlaceholderData || entries.isPlaceholderData,
    error: appts.error || entries.error,
    refetch: () => {
      appts.refetch();
      entries.refetch();
    },
  };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

function Chart({ rows }: { rows: MonthRow[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const ticks = niceTicks(Math.max(...rows.flatMap((r) => [r.ganhos, r.gastos])));
  const top = ticks[ticks.length - 1];
  const compact = top >= 1_000_000; // R$ 10.000 em centavos
  const tickLabel = (c: number) => (compact ? compactBRL : fullBRL).format(c / 100);

  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = H - M.top - M.bottom;
  const band = plotW / rows.length;
  const barW = Math.max(6, Math.min(BAR_MAX, band * 0.3));
  const y = (c: number) => M.top + plotH - (c / top) * plotH;
  const tipRow = active != null ? rows[active] : null;

  return (
    <div ref={ref} className="trend-plot" onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={`Ganhos e gastos de ${monthName(rows[0].month)} a ${monthName(rows[rows.length - 1].month)}. Valores na tabela.`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'trend-base' : 'trend-grid'} />
              <text x={M.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="trend-tick">{tickLabel(t)}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const cx = M.left + band * i + band / 2;
            const isLast = i === rows.length - 1;
            return (
              <g key={r.month}>
                {active === i && <rect x={cx - band / 2 + 2} y={M.top - 6} width={band - 4} height={plotH + 6} rx={8} className="trend-hover" />}
                {SERIES.map((s, j) => {
                  const v = r[s.key as SeriesKey];
                  if (v <= 0) return null;
                  const x = cx - barW - PAIR_GAP / 2 + j * (barW + PAIR_GAP);
                  const h = Math.max(1, plotH - (y(v) - M.top));
                  return <path key={s.key} d={barPath(x, M.top + plotH - h, barW, h)} fill={s.color} />;
                })}
                <text x={cx} y={H - 8} textAnchor="middle" className={`trend-x ${isLast ? 'current' : ''}`}>
                  {fmtKey(r.month, 'MMM')}
                </text>
                {/* Área de toque: a coluna inteira do mês, maior que as barras. */}
                <rect
                  x={cx - band / 2}
                  y={0}
                  width={band}
                  height={H}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${monthName(r.month)}: ganhos ${formatMoney(r.ganhos)}, gastos ${formatMoney(r.gastos)}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerMove={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  style={{ outline: 'none', cursor: 'default' }}
                />
              </g>
            );
          })}
        </svg>
      )}
      {tipRow && active != null && (
        <div
          className="trend-tip"
          role="status"
          style={{
            left: Math.min(Math.max(M.left + band * active + band / 2, 90), width - 90),
            top: Math.max(4, y(Math.max(tipRow.ganhos, tipRow.gastos)) - 8),
          }}
        >
          <span className="trend-tip-title">{monthName(tipRow.month)}</span>
          {SERIES.map((s) => (
            <span key={s.key} className="trend-tip-row">
              <i style={{ background: s.color }} aria-hidden />
              <strong>{formatMoney(tipRow[s.key as SeriesKey])}</strong>
              <span>{s.label}</span>
            </span>
          ))}
          <span className="trend-tip-row trend-tip-diff">
            <strong>{formatMoney(tipRow.ganhos - tipRow.gastos)}</strong>
            <span>diferença</span>
          </span>
        </div>
      )}
    </div>
  );
}

/** Evolução de ganhos e gastos nos 6 meses que terminam no mês escolhido. */
export function FinanceTrend({ lastMonth }: { lastMonth: string }) {
  const { rows, loading, refreshing, error, refetch } = useTrendData(lastMonth);
  const [asTable, setAsTable] = useState(false);
  const empty = rows?.every((r) => r.ganhos === 0 && r.gastos === 0);

  return (
    <div className="card trend-card">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3>Últimos 6 meses</h3>
          <div className="trend-legend" aria-hidden={asTable}>
            {SERIES.map((s) => (
              <span key={s.key}>
                <i style={{ background: s.color }} aria-hidden /> {s.label}
              </span>
            ))}
          </div>
        </div>
        <Button size="sm" variant="ghost" icon={asTable ? <BarChart3 /> : <Table2 />} onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Ver gráfico' : 'Ver tabela'}
        </Button>
      </div>
      <div className="card-body" style={{ opacity: refreshing ? 0.5 : 1, transition: 'opacity 0.2s' }}>
        {loading ? (
          <Skeleton h={H} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !rows ? null : empty && !asTable ? (
          <p className="small muted trend-empty">Ainda não há ganhos nem gastos registrados nestes meses.</p>
        ) : asTable ? (
          <div className="table-wrap">
            <table className="table trend-table">
              <thead>
                <tr>
                  <th scope="col">Mês</th>
                  <th scope="col">Ganhos</th>
                  <th scope="col">Gastos</th>
                  <th scope="col">Diferença</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <th scope="row">{monthName(r.month)}</th>
                    <td>{formatMoney(r.ganhos)}</td>
                    <td>{formatMoney(r.gastos)}</td>
                    <td>{formatMoney(r.ganhos - r.gastos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Chart rows={rows} />
        )}
      </div>
    </div>
  );
}
