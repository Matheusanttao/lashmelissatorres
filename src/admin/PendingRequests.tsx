import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Ban, BellRing, CircleCheck, Eye, MessageCircle, MessageSquareQuote } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { capitalize, fmt, formatDuration, formatMoney, formatPhone, formatTime } from '@/lib/format';
import { appointmentVars, DEFAULT_TEMPLATES, fillTemplate, whatsappLink } from '@/lib/whatsapp';
import type { Appointment } from '@/lib/types';
import { setAppointmentStatus, useBookingSettings, useInvalidate, usePendingAppointments } from './api';
import { useAdminActions } from './AdminActions';
import { Button, ButtonAnchor } from '@/components/ui/Button';
import { Modal, useConfirm } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';

type Decision = 'confirmado' | 'cancelado';

function requestedAgo(a: Appointment) {
  try {
    const created = new Date(a.created_at);
    if (Date.now() - created.getTime() < 60_000) return 'agora mesmo';
    return formatDistanceToNowStrict(created, { locale: ptBR, addSuffix: true });
  } catch {
    return '';
  }
}

/** Uma solicitação com os botões Confirmar, Recusar e Detalhes. */
function ApprovalItem({ a, decision, onDecided }: { a: Appointment; decision?: Decision; onDecided: (d: Decision) => void }) {
  const actions = useAdminActions();
  const invalidate = useInvalidate();
  const toast = useToast();
  const confirm = useConfirm();
  const settings = useBookingSettings();
  const { content } = useSiteContent();
  const [busy, setBusy] = useState<Decision | null>(null);

  const client = a.client;
  const vars = client
    ? appointmentVars({ clientName: client.name, studioName: content.studioName, serviceName: a.service_name, startsAt: a.starts_at })
    : null;
  const message = vars
    ? fillTemplate(decision === 'cancelado' ? DEFAULT_TEMPLATES.decline : settings.data?.msg_confirm || DEFAULT_TEMPLATES.confirm, vars)
    : '';

  async function decide(d: Decision) {
    if (d === 'cancelado') {
      const ok = await confirm({
        title: 'Recusar esta solicitação?',
        message: `${client?.name ?? 'Cliente'} · ${a.service_name} · ${fmt(a.starts_at, "dd/MM 'às' HH:mm")}. O horário volta a ficar livre no site.`,
        confirmLabel: 'Recusar',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy(d);
    try {
      await setAppointmentStatus(a.id, d);
      await invalidate('appointments', 'admin-slots');
      onDecided(d);
      toast.success(d === 'confirmado' ? 'Agendamento confirmado.' : 'Solicitação recusada. O horário foi liberado.');
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={`approval ${decision ? `is-${decision}` : ''}`}>
      <div className="approval-when">
        <strong>{formatTime(a.starts_at)}</strong>
        <span>{capitalize(fmt(a.starts_at, 'EEE dd/MM'))}</span>
      </div>
      <div className="approval-info">
        <strong className="approval-name">{client?.name ?? 'Cliente'}</strong>
        <span>
          {a.service_name} · {formatDuration(a.duration_minutes)} · {a.price_is_from ? 'a partir de ' : ''}{formatMoney(a.price_cents)}
        </span>
        <span className="approval-meta">
          {client?.whatsapp && <>WhatsApp {formatPhone(client.whatsapp)} · </>}
          {a.source === 'site' ? 'pediu pelo site' : 'criado no painel'} {requestedAgo(a)}
        </span>
        {a.client_message && (
          <p className="approval-note">
            <MessageSquareQuote aria-hidden /> “{a.client_message}”
          </p>
        )}
      </div>
      <div className="approval-actions">
        {decision ? (
          <>
            <span className={`badge ${decision === 'confirmado' ? 'badge-success' : 'badge-danger'}`}>
              {decision === 'confirmado' ? <CircleCheck aria-hidden /> : <Ban aria-hidden />}
              {decision === 'confirmado' ? 'Confirmado' : 'Recusado'}
            </span>
            {client?.whatsapp && (
              <ButtonAnchor size="sm" variant="whatsapp" href={whatsappLink(client.whatsapp, message)} target="_blank" rel="noopener noreferrer" icon={<MessageCircle />}>
                Avisar no WhatsApp
              </ButtonAnchor>
            )}
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" icon={<Eye />} onClick={() => actions.openAppointment(a.id)}>
              Detalhes
            </Button>
            <Button size="sm" variant="danger-soft" icon={<Ban />} loading={busy === 'cancelado'} disabled={!!busy} onClick={() => decide('cancelado')}>
              Recusar
            </Button>
            <Button size="sm" icon={<CircleCheck />} loading={busy === 'confirmado'} disabled={!!busy} onClick={() => decide('confirmado')}>
              Confirmar
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Lista de solicitações. Depois de confirmar ou recusar, o item continua
 * visível (com o botão de avisar no WhatsApp) até a lista ser fechada.
 */
function ApprovalList({ appointments }: { appointments: Appointment[] }) {
  const [decided, setDecided] = useState<Record<string, { a: Appointment; d: Decision }>>({});
  const items = useMemo(() => {
    const map = new Map<string, Appointment>();
    Object.values(decided).forEach(({ a }) => map.set(a.id, a));
    appointments.forEach((a) => map.set(a.id, a));
    return [...map.values()].sort((x, y) => x.starts_at.localeCompare(y.starts_at));
  }, [appointments, decided]);

  return (
    <div className="approval-list">
      {items.map((a) => (
        <ApprovalItem
          key={a.id}
          a={a}
          decision={decided[a.id]?.d}
          onDecided={(d) => setDecided((x) => ({ ...x, [a.id]: { a, d } }))}
        />
      ))}
    </div>
  );
}

/** Bloco “Agendamentos para aprovar”, no topo de Lembretes e tarefas. */
export function ApprovalTasks() {
  const pending = usePendingAppointments();
  const [snapshot, setSnapshot] = useState<Appointment[]>([]);
  // Guarda o que já apareceu para o bloco não sumir logo após a decisão.
  useEffect(() => {
    if (!pending.data) return;
    setSnapshot((prev) => {
      const ids = new Set(pending.data.map((a) => a.id));
      return [...pending.data, ...prev.filter((a) => !ids.has(a.id))];
    });
  }, [pending.data]);

  if (!snapshot.length) return null;
  const open = pending.data?.length ?? 0;
  return (
    <div className="card approval-card" style={{ marginBottom: 20 }}>
      <div className="card-head">
        <div>
          <h3 className="row" style={{ gap: 8 }}>
            <BellRing size={20} color="var(--warning)" aria-hidden /> Agendamentos para aprovar
          </h3>
          <p className="small muted" style={{ marginTop: 2 }}>
            Pedidos aguardando a sua resposta. O horário fica reservado até você confirmar ou recusar.
          </p>
        </div>
        {open > 0 && <span className="badge badge-warning">{open}</span>}
      </div>
      <ApprovalList appointments={snapshot} />
    </div>
  );
}

// ---------- Aviso automático de nova solicitação ----------------------
const SEEN_KEY = 'lash-seen-requests';

function loadSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveSeen(ids: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-300)));
  } catch {
    /* sem armazenamento local: o aviso pode reaparecer, sem outro efeito */
  }
}

/** Toque curto e discreto. Se o navegador bloquear o som, segue em silêncio. */
function chime() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t0 = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = t0 + i * 0.16;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
    window.setTimeout(() => ctx.close(), 1500);
  } catch {
    /* sem áudio */
  }
}

/**
 * Abre um aviso quando chega uma solicitação pelo site que você ainda não viu:
 * na hora (tempo real / atualização a cada minuto) ou ao entrar no painel.
 */
export function NewRequestsAlert() {
  const pending = usePendingAppointments();
  const { pathname } = useLocation();
  const { content } = useSiteContent();
  const [queue, setQueue] = useState<Appointment[]>([]);
  const firstLoad = useRef(true);

  // “(2) Painel · Estúdio”: o número de pendentes na aba, sobre o título que o layout definir.
  const pendingCount = pending.data?.length ?? 0;
  useEffect(() => {
    const strip = () => document.title.replace(/^\(\d+\)\s*/, '');
    document.title = pendingCount ? `(${pendingCount}) ${strip()}` : strip();
    return () => {
      document.title = strip();
    };
  }, [pendingCount, pathname, content.studioName]);

  useEffect(() => {
    if (!pending.data) return;
    const seen = new Set(loadSeen());
    const fresh = pending.data.filter((a) => a.source === 'site' && !seen.has(a.id));
    const isFirst = firstLoad.current;
    firstLoad.current = false;
    setQueue((q) => {
      const have = new Set(q.map((a) => a.id));
      const add = fresh.filter((a) => !have.has(a.id));
      if (!add.length) return q;
      // Som só para o que chega com o painel aberto, não ao entrar.
      if (!isFirst) chime();
      return [...q, ...add];
    });
  }, [pending.data]);

  function close() {
    saveSeen([...loadSeen(), ...queue.map((a) => a.id)]);
    setQueue([]);
  }

  const n = queue.length;
  return (
    <Modal
      open={n > 0}
      onClose={close}
      persistent
      title={n === 1 ? 'Nova solicitação de agendamento' : `${n} novas solicitações de agendamento`}
      description="Pedido feito pelo site. O horário já fica reservado até você confirmar ou recusar."
      footer={
        <>
          <Link to="/admin/lembretes" className="btn btn-ghost" onClick={close}>
            Abrir lembretes
          </Link>
          <Button onClick={close}>Fechar</Button>
        </>
      }
    >
      <ApprovalList appointments={queue} />
      <p className="small subtle" style={{ marginTop: 14 }}>
        Prefere decidir depois? A solicitação continua em <strong>Lembretes e tarefas</strong> e na Visão geral.
      </p>
    </Modal>
  );
}
