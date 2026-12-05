import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarSearch, Check, Copy, MessageCircle, RotateCcw } from 'lucide-react';
import { db } from '@/lib/supabase';
import { useSiteContent } from '@/hooks/useSiteContent';
import {
  addDays, capitalize, diffDays, fmtKey, formatDuration, formatTime, minutesOfDay, startOfWeek, todayKey,
} from '@/lib/format';
import { fillTemplate } from '@/lib/whatsapp';
import type { Service } from '@/lib/types';
import { unwrap, useServices } from '../api';
import { Button, ButtonAnchor } from '@/components/ui/Button';
import { Callout, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Checkbox, SelectInput, TextArea, TextInput } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

type Range = '7d' | 'semana' | 'proxima' | '15d' | 'custom';

const RANGES: { value: Range; label: string }[] = [
  { value: '7d', label: 'Próximos 7 dias' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'proxima', label: 'Próxima semana' },
  { value: '15d', label: 'Próximos 15 dias' },
  { value: 'custom', label: 'Escolher datas' },
];

const MAX_DAYS = 31;

interface Prefs {
  intro: string;
  outro: string;
  byPeriod: boolean;
  hourly: boolean;
  link: boolean;
}

const DEFAULT_PREFS: Prefs = {
  intro: '✨ Horários disponíveis — {estudio} ✨\n{servico}',
  outro: 'Para reservar, é só me responder por aqui 💕',
  byPeriod: false,
  hourly: false,
  link: true,
};

const PREFS_KEY = 'lash-slots-message';

function loadPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    return { ...DEFAULT_PREFS, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* sem armazenamento local: só não lembra as preferências */
  }
}

function rangeDates(range: Range, customFrom: string, customTo: string): [string, string] {
  const today = todayKey();
  switch (range) {
    case '7d':
      return [today, addDays(today, 6)];
    case '15d':
      return [today, addDays(today, 14)];
    case 'semana':
      return [today, addDays(startOfWeek(today), 6)];
    case 'proxima': {
      const next = addDays(startOfWeek(today), 7);
      return [next, addDays(next, 6)];
    }
    case 'custom':
      return [customFrom, customTo];
  }
}

/** "Segunda, 07/12" */
function dayTitle(key: string) {
  return `${capitalize(fmtKey(key, 'EEEE').replace('-feira', ''))}, ${fmtKey(key, 'dd/MM')}`;
}

interface DaySlots {
  day: string;
  times: { label: string; minutes: number }[];
}

/** Horários livres, exatamente como o site oferece para as clientes. */
function useFreeSlots(serviceId: string, from: string, to: string, enabled: boolean) {
  return useQuery({
    // Começa com 'admin-slots' para atualizar sozinho quando a agenda muda.
    queryKey: ['admin-slots', 'message', serviceId, from, to],
    enabled,
    queryFn: async (): Promise<DaySlots[]> => {
      const days = unwrap(
        await db().rpc('get_available_days', { p_service_id: serviceId, p_from: from, p_to: to }),
      ) as { day: string; slots: number }[];
      const lists = await Promise.all(
        days.map((d) => db().rpc('get_available_slots', { p_service_id: serviceId, p_date: d.day })),
      );
      return days
        .map((d, i) => ({
          day: d.day,
          times: (unwrap(lists[i]) as { starts_at: string }[]).map((s) => ({
            label: formatTime(s.starts_at),
            minutes: minutesOfDay(s.starts_at),
          })),
        }))
        .filter((d) => d.times.length);
    },
  });
}

function buildMessage(opts: {
  days: DaySlots[];
  prefs: Prefs;
  service: Service;
  studioName: string;
  bookingUrl: string;
}): string {
  const { days, prefs, service, studioName, bookingUrl } = opts;
  const vars = { estudio: studioName, servico: `${service.name} (${formatDuration(service.duration_minutes)})` };
  const parts: string[] = [];
  const intro = fillTemplate(prefs.intro, vars).trim();
  if (intro) parts.push(intro);

  for (const d of days) {
    const times = prefs.hourly ? d.times.filter((t) => t.minutes % 60 === 0) : d.times;
    if (!times.length) continue;
    const lines = [`*${dayTitle(d.day)}*`];
    if (prefs.byPeriod) {
      const groups: [string, typeof times][] = [
        ['Manhã', times.filter((t) => t.minutes < 12 * 60)],
        ['Tarde', times.filter((t) => t.minutes >= 12 * 60 && t.minutes < 18 * 60)],
        ['Noite', times.filter((t) => t.minutes >= 18 * 60)],
      ];
      for (const [name, list] of groups) {
        if (list.length) lines.push(`${name}: ${list.map((t) => t.label).join(' · ')}`);
      }
    } else {
      lines.push(times.map((t) => t.label).join(' · '));
    }
    parts.push(lines.join('\n'));
  }

  const outro = fillTemplate(prefs.outro, vars).trim();
  if (outro) parts.push(outro);
  if (prefs.link) parts.push(`Ou agende online: ${bookingUrl}`);
  return parts.join('\n\n');
}

export function SlotsMessage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const { content } = useSiteContent();
  const services = useServices();
  const active = useMemo(() => (services.data ?? []).filter((s) => s.active), [services.data]);

  const [serviceId, setServiceId] = useState('');
  const [range, setRange] = useState<Range>('7d');
  const [customFrom, setCustomFrom] = useState(todayKey());
  const [customTo, setCustomTo] = useState(addDays(todayKey(), 6));
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [text, setText] = useState('');
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Serviço padrão: o primeiro em destaque, senão o primeiro ativo.
  useEffect(() => {
    if (!open || !active.length) return;
    if (!active.some((s) => s.id === serviceId)) {
      setServiceId((active.find((s) => s.featured && s.type === 'aplicacao') ?? active.find((s) => s.featured) ?? active[0]).id);
    }
  }, [open, active, serviceId]);

  useEffect(() => savePrefs(prefs), [prefs]);

  const [from, to] = rangeDates(range, customFrom, customTo);
  const span = diffDays(to, from);
  const rangeError =
    !from || !to ? 'Escolha as duas datas.'
      : span < 0 ? 'A data final precisa ser depois da inicial.'
        : span >= MAX_DAYS ? `Escolha no máximo ${MAX_DAYS} dias.`
          : to < todayKey() ? 'Escolha datas a partir de hoje.'
            : null;
  const queryFrom = from < todayKey() ? todayKey() : from;

  const service = active.find((s) => s.id === serviceId);
  const slots = useFreeSlots(serviceId, queryFrom, to, open && !!service && !rangeError);

  const bookingUrl = `${window.location.origin}/agendar${service ? `?servico=${service.id}` : ''}`;
  const generated = useMemo(() => {
    if (!slots.data || !service) return '';
    return buildMessage({ days: slots.data, prefs, service, studioName: content.studioName, bookingUrl });
  }, [slots.data, prefs, service, content.studioName, bookingUrl]);

  const totalTimes = (slots.data ?? []).reduce(
    (n, d) => n + (prefs.hourly ? d.times.filter((t) => t.minutes % 60 === 0).length : d.times.length),
    0,
  );
  const hasHalfHours = (slots.data ?? []).some((d) => d.times.some((t) => t.minutes % 60 !== 0));

  // Sempre que as opções mudam, a mensagem é gerada de novo.
  useEffect(() => {
    setText(generated);
    setEdited(false);
  }, [generated]);

  useEffect(() => {
    if (!open) setCopied(false);
  }, [open]);

  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v }));

  /** Copia o texto; se o navegador bloquear a área de transferência, copia selecionando o campo. */
  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const el = textRef.current;
      if (el) {
        el.focus();
        el.select();
        try {
          ok = document.execCommand('copy');
        } catch {
          ok = false;
        }
        el.setSelectionRange(0, 0);
      }
    }
    if (ok) {
      setCopied(true);
      toast.success('Mensagem copiada. É só colar no WhatsApp ou no Instagram.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      textRef.current?.select();
      toast.error('Não foi possível copiar automaticamente. O texto ficou selecionado: copie manualmente.');
    }
  }

  const noServices = services.isSuccess && !active.length;
  const ready = !!text && !!totalTimes;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Mensagem de horários livres"
      description="Monte uma mensagem com os horários disponíveis para mandar às clientes ou postar no status."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Fechar</Button>
          <ButtonAnchor
            variant="whatsapp"
            href={ready ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined}
            target="_blank"
            rel="noopener noreferrer"
            icon={<MessageCircle />}
            aria-disabled={!ready}
            className={ready ? undefined : 'is-disabled'}
            onClick={(e) => { if (!ready) e.preventDefault(); }}
          >
            Abrir no WhatsApp
          </ButtonAnchor>
          <Button icon={copied ? <Check /> : <Copy />} disabled={!ready} onClick={copy}>
            {copied ? 'Copiada!' : 'Copiar mensagem'}
          </Button>
        </>
      }
    >
      {noServices ? (
        <EmptyState
          icon={CalendarSearch}
          title="Nenhum serviço ativo"
          text="Os horários livres dependem da duração do procedimento. Ative um serviço em “Serviços e preços”."
        />
      ) : (
        <div className="slots-msg">
          <div className="slots-msg-options">
            <SelectInput
              label="Calcular horários para"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              hint="Cada procedimento tem uma duração, por isso os horários mudam."
            >
              {active.map((s) => (
                <option key={s.id} value={s.id}>{s.name} · {formatDuration(s.duration_minutes)}</option>
              ))}
            </SelectInput>

            <div className="field">
              <span className="field-label">Período</span>
              <div className="chips slots-msg-ranges">
                {RANGES.map((r) => (
                  <button key={r.value} type="button" className="chip" aria-pressed={range === r.value} onClick={() => setRange(r.value)}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {range === 'custom' && (
              <div className="form-grid">
                <TextInput label="De" type="date" value={customFrom} min={todayKey()} onChange={(e) => setCustomFrom(e.target.value)} />
                <TextInput label="Até" type="date" value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} />
              </div>
            )}
            {rangeError && <p className="field-error" role="alert">{rangeError}</p>}

            <div className="slots-msg-checks">
              <Checkbox checked={prefs.byPeriod} onChange={(v) => setPref('byPeriod', v)}>Separar manhã, tarde e noite</Checkbox>
              {(hasHalfHours || prefs.hourly) && (
                <Checkbox checked={prefs.hourly} onChange={(v) => setPref('hourly', v)}>Mostrar só horários cheios (09:00, 10:00…)</Checkbox>
              )}
              <Checkbox checked={prefs.link} onChange={(v) => setPref('link', v)}>Incluir link para agendar online</Checkbox>
            </div>

            <details className="slots-msg-texts">
              <summary>Personalizar abertura e fechamento</summary>
              <TextArea
                label="Abertura"
                rows={2}
                value={prefs.intro}
                onChange={(e) => setPref('intro', e.target.value)}
                hint="Use {estudio} e {servico} para preencher automaticamente."
              />
              <TextArea label="Fechamento" rows={2} value={prefs.outro} onChange={(e) => setPref('outro', e.target.value)} />
              <Button size="sm" variant="ghost" icon={<RotateCcw />} onClick={() => setPrefs((p) => ({ ...p, intro: DEFAULT_PREFS.intro, outro: DEFAULT_PREFS.outro }))}>
                Voltar ao texto padrão
              </Button>
            </details>
          </div>

          <div className="slots-msg-preview">
            <div className="row-between">
              <span className="field-label">Mensagem</span>
              {slots.data && !rangeError && (
                <span className="small muted">
                  {totalTimes} horário{totalTimes === 1 ? '' : 's'} em {slots.data.length} dia{slots.data.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
            {rangeError ? (
              <div className="slots-msg-empty small muted">Ajuste o período para ver os horários.</div>
            ) : slots.isLoading || services.isLoading ? (
              <Skeleton h={300} r={12} />
            ) : slots.error ? (
              <ErrorState error={slots.error} onRetry={() => slots.refetch()} />
            ) : !totalTimes ? (
              <div className="slots-msg-empty">
                <EmptyState
                  icon={CalendarSearch}
                  title="Nenhum horário livre"
                  text="Não há horários disponíveis para esse procedimento no período. Tente outro período ou outro serviço."
                />
              </div>
            ) : (
              <>
                <textarea
                  ref={textRef}
                  className="textarea slots-msg-text"
                  value={text}
                  onChange={(e) => { setText(e.target.value); setEdited(true); }}
                  aria-label="Mensagem gerada"
                  spellCheck={false}
                />
                {edited ? (
                  <button type="button" className="link small" onClick={() => { setText(generated); setEdited(false); }}>
                    Desfazer minhas alterações no texto
                  </button>
                ) : (
                  <p className="small subtle">Você pode ajustar o texto à vontade antes de copiar.</p>
                )}
              </>
            )}
            <Callout tone="info">
              <span className="small">
                São os mesmos horários que o site mostra para as clientes: já descontam atendimentos marcados, pausas,
                bloqueios e a antecedência mínima. A lista se atualiza sozinha se a agenda mudar.
              </span>
            </Callout>
          </div>
        </div>
      )}
    </Modal>
  );
}
