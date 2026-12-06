import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck2 } from 'lucide-react';
import { db } from '@/lib/supabase';
import {
  ACTIVE_STATUSES, addDays, dateKey, formatDuration, formatMoney, formatTime, spToDate, STATUS_LABEL, timeToMinutes,
  todayKey, SERVICE_TYPE_LABEL, fmt, weekday,
} from '@/lib/format';
import type { Appointment, AppointmentStatus, Service } from '@/lib/types';
import { unwrap, useAppointments, useBlocks, useBookingSettings, useInvalidate, useServices, useWorkingHours } from '../api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Checkbox, MoneyInput, SelectInput, Switch, TextArea, TextInput } from '@/components/ui/Field';
import { Callout, Spinner } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { ClientPicker } from './ClientPicker';

export interface AppointmentDefaults {
  date?: string;
  time?: string;
  clientId?: string;
  serviceId?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Atendimento existente: edição/reagendamento. */
  appointment?: Appointment | null;
  defaults?: AppointmentDefaults;
  onSaved?: (a: Appointment) => void;
}

const STATUSES: AppointmentStatus[] = ['confirmado', 'pendente', 'concluido', 'cancelado', 'nao_compareceu'];

/** Separador usado no nome quando o atendimento tem mais de um serviço. */
const SERVICE_SEPARATOR = ' + ';
const MAX_DURATION = 600;

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Descobre quais serviços um atendimento já salvo contém. O atendimento guarda
 * só o serviço principal (service_id); os demais são reconhecidos pelo nome
 * combinado ("Volume Russo + Remoção").
 */
function servicesFromAppointment(a: Appointment, all: Service[]): string[] {
  const main = all.find((s) => s.id === a.service_id);
  if (main && sameName(main.name, a.service_name)) return [main.id];
  const parts = a.service_name.split(SERVICE_SEPARATOR).map((n) => all.find((s) => sameName(s.name, n)));
  if (parts.length > 1 && parts.every(Boolean)) return [...new Set(parts.map((s) => s!.id))];
  return a.service_id ? [a.service_id] : [];
}

/** Faixa de horários sugeridos quando o atendimento é uma exceção. */
const EXCEPTION_FROM = 6 * 60;
const EXCEPTION_TO = 23 * 60;
const EXCEPTION_STEP = 30;

const isDateKey = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Atendimento ativo que ocupa parte do período [início, fim + intervalo).
 * É a mesma regra do banco: nunca dá para marcar por cima de outra cliente.
 */
function findConflict(appts: Appointment[], startMs: number, occupiedMinutes: number, excludeId?: string) {
  const end = startMs + occupiedMinutes * 60000;
  return appts.find(
    (a) =>
      a.id !== excludeId &&
      ACTIVE_STATUSES.includes(a.status) &&
      new Date(a.starts_at).getTime() < end &&
      new Date(a.occupied_until).getTime() > startMs,
  );
}

export function AppointmentForm({ open, onClose, appointment, defaults, onSaved }: Props) {
  const services = useServices();
  const invalidate = useInvalidate();
  const toast = useToast();
  const editing = !!appointment;

  const [clientId, setClientId] = useState<string | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState('');
  const [duration, setDuration] = useState(60);
  const [price, setPrice] = useState<number | null>(0);
  const [status, setStatus] = useState<AppointmentStatus>('confirmado');
  const [notes, setNotes] = useState('');
  const [exception, setException] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  // Ajustes que dependem da lista de serviços já carregada, feitos uma vez por abertura.
  const pendingInit = useRef<'edit' | 'new' | null>(null);

  // Serviços marcados, na ordem do catálogo (aplicação → manutenção → remoção).
  const selected = useMemo(
    () => (services.data ?? []).filter((s) => serviceIds.includes(s.id)),
    [services.data, serviceIds],
  );
  // O primeiro serviço é o principal: define o tipo e o lembrete de manutenção.
  const primaryId = selected[0]?.id ?? '';

  /** Soma duração e valor dos serviços marcados. */
  function applyTotals(ids: string[]) {
    const list = (services.data ?? []).filter((s) => ids.includes(s.id));
    if (!list.length) return;
    setDuration(Math.min(MAX_DURATION, list.reduce((t, s) => t + s.duration_minutes, 0)));
    setPrice(list.reduce((t, s) => t + s.price_cents, 0));
  }

  function toggleService(id: string, on: boolean) {
    const next = on ? [...serviceIds, id] : serviceIds.filter((x) => x !== id);
    setServiceIds(next);
    applyTotals(next);
  }

  // Preenche o formulário a cada abertura.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setTouched(false);
    if (appointment) {
      setClientId(appointment.client_id);
      setServiceIds(appointment.service_id ? [appointment.service_id] : []);
      setDate(dateKey(appointment.starts_at));
      setTime(formatTime(appointment.starts_at));
      setDuration(appointment.duration_minutes);
      setPrice(appointment.price_cents);
      setStatus(appointment.status);
      setNotes(appointment.internal_notes ?? '');
      setException(!!appointment.is_exception);
      pendingInit.current = 'edit';
    } else {
      setClientId(defaults?.clientId ?? null);
      setServiceIds(defaults?.serviceId ? [defaults.serviceId] : []);
      setDate(defaults?.date ?? todayKey());
      setTime(defaults?.time ?? '');
      setStatus('confirmado');
      setNotes('');
      setException(false);
      pendingInit.current = defaults?.serviceId ? 'new' : null;
    }
  }, [open, appointment, defaults]);

  // Assim que os serviços estiverem carregados: na edição, reconhece todos os
  // serviços do atendimento (sem mexer em duração e valor salvos); num novo
  // atendimento com serviço sugerido, usa a duração e o valor dele.
  useEffect(() => {
    if (!open || !pendingInit.current || !services.data) return;
    if (pendingInit.current === 'edit' && appointment) {
      setServiceIds(servicesFromAppointment(appointment, services.data));
    } else if (pendingInit.current === 'new' && defaults?.serviceId) {
      applyTotals([defaults.serviceId]);
    }
    pendingInit.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, appointment, defaults, services.data]);

  // Agenda do dia escolhido: atendimentos, folgas/bloqueios, expediente e pausas.
  const validDate = isDateKey(date);
  const dayKey = validDate ? date : todayKey();
  const dayFrom = spToDate(dayKey).toISOString();
  const dayTo = spToDate(addDays(dayKey, 1)).toISOString();
  const dayAppts = useAppointments(dayFrom, dayTo, open && validDate);
  const dayBlocks = useBlocks(dayFrom, dayTo, open && validDate);
  const workingHours = useWorkingHours();
  const settings = useBookingSettings();
  // Intervalo depois do atendimento: o já salvo, ou o padrão das configurações.
  const buffer = editing ? appointment!.buffer_minutes : settings.data?.buffer_minutes ?? 0;

  const active = ACTIVE_STATUSES.includes(status);
  const startMs = validDate && /^\d{2}:\d{2}$/.test(time) ? spToDate(date, time).getTime() : null;

  // Outra cliente já marcada nesse horário (contando o intervalo).
  const conflict = useMemo(
    () =>
      startMs != null && duration > 0 && active && dayAppts.data
        ? findConflict(dayAppts.data, startMs, duration + buffer, appointment?.id) ?? null
        : null,
    [startMs, duration, buffer, active, dayAppts.data, appointment?.id],
  );

  // Por que o horário está fora da agenda normal (null = dentro do expediente).
  const outsideReason = useMemo(() => {
    if (startMs == null || duration <= 0 || !workingHours.data) return null;
    const endMs = startMs + duration * 60000;
    const block = (dayBlocks.data ?? []).find(
      (b) => new Date(b.starts_at).getTime() < endMs && new Date(b.ends_at).getTime() > startMs,
    );
    if (block) {
      return block.kind === 'folga'
        ? 'Esse dia está marcado como folga.'
        : `Esse horário está bloqueado na agenda${block.reason ? ` (${block.reason})` : ''}.`;
    }
    const wd = weekday(date);
    const hours = workingHours.data.hours.find((h) => h.weekday === wd);
    if (!hours?.is_working) return 'Esse dia está sem expediente.';
    const s = timeToMinutes(time);
    const e = s + duration;
    if (s < timeToMinutes(hours.start_time) || e > timeToMinutes(hours.end_time)) {
      return `Esse horário fica fora do seu expediente (${hours.start_time.slice(0, 5)} às ${hours.end_time.slice(0, 5)}).`;
    }
    const pause = workingHours.data.breaks.find(
      (b) => b.weekday === wd && timeToMinutes(b.start_time) < e && timeToMinutes(b.end_time) > s,
    );
    if (pause) {
      return `Esse horário cai na pausa${pause.label ? ` (${pause.label})` : ''} das ${pause.start_time.slice(0, 5)} às ${pause.end_time.slice(0, 5)}.`;
    }
    return null;
  }, [startMs, duration, date, time, workingHours.data, dayBlocks.data]);

  // Na exceção: qualquer horário do dia que não bata com outra cliente.
  const exceptionSlots = useMemo(() => {
    if (!exception || !validDate || duration <= 0 || !dayAppts.data) return [];
    const out: string[] = [];
    for (let m = EXCEPTION_FROM; m + duration <= EXCEPTION_TO; m += EXCEPTION_STEP) {
      const t = hhmm(m);
      if (!findConflict(dayAppts.data, spToDate(date, t).getTime(), duration + buffer, appointment?.id)) out.push(t);
    }
    return out;
  }, [exception, validDate, date, duration, buffer, dayAppts.data, appointment?.id]);

  const suggestions = useQuery({
    queryKey: ['admin-slots', primaryId, date, appointment?.id, duration],
    enabled: open && !exception && !!primaryId && validDate && duration > 0,
    queryFn: async () =>
      (unwrap(
        await db().rpc('admin_available_slots', {
          p_service_id: primaryId,
          p_date: date,
          p_exclude_id: appointment?.id ?? null,
          p_duration: duration,
        }),
      ) as { starts_at: string }[]).map((s) => formatTime(s.starts_at)),
  });

  const conflictText = conflict
    ? `Esse horário bate com o atendimento de ${conflict.client?.name ?? 'outra cliente'} (${formatTime(conflict.starts_at)} às ${formatTime(conflict.ends_at)}${conflict.buffer_minutes ? ` + ${conflict.buffer_minutes} min de intervalo` : ''}). Escolha outro horário.`
    : null;

  async function save() {
    setTouched(true);
    if (!clientId || !selected.length || !validDate || startMs == null || !duration) {
      setError('Preencha cliente, serviço, data e horário.');
      return;
    }
    const starts = new Date(startMs).toISOString();
    // Só cobra a exceção quando o horário muda (editar só o valor ou a
    // observação de um atendimento antigo continua livre).
    const scheduleChanged =
      !editing ||
      new Date(appointment!.starts_at).getTime() !== startMs ||
      appointment!.duration_minutes !== duration ||
      (!ACTIVE_STATUSES.includes(appointment!.status) && active);
    if (conflictText) {
      setError(conflictText);
      return;
    }
    if (active && outsideReason && !exception && scheduleChanged) {
      setError(`${outsideReason} Para marcar mesmo assim, ative a opção “Exceção”.`);
      return;
    }
    setSaving(true);
    setError(null);
    const payload = {
      client_id: clientId,
      service_id: selected[0].id,
      service_name: selected.map((s) => s.name).join(SERVICE_SEPARATOR),
      service_type: selected[0].type,
      duration_minutes: duration,
      price_cents: price ?? 0,
      price_is_from: false,
      starts_at: starts,
      status,
      internal_notes: notes || null,
      // Só envia o campo quando é usado: assim o painel continua salvando
      // mesmo antes da atualização do banco que cria a coluna.
      ...(exception || appointment?.is_exception ? { is_exception: exception } : {}),
    };
    try {
      const res = editing
        ? await db().from('appointments').update(payload).eq('id', appointment!.id).select('*, client:clients(id,name,whatsapp,email)').single()
        : await db().from('appointments').insert({ ...payload, source: 'painel' }).select('*, client:clients(id,name,whatsapp,email)').single();
      const saved = unwrap(res) as Appointment;
      await invalidate('appointments', 'admin-slots', 'available-slots', 'available-days', 'maintenance-suggestions');
      toast.success(editing ? 'Atendimento atualizado.' : 'Atendimento agendado.');
      onSaved?.(saved);
      onClose();
    } catch (e) {
      const err = e as { message?: string; code?: string; hint?: string };
      setError(
        err.code === '23P01'
          ? 'Esse horário se sobrepõe a outro atendimento. Escolha um dos horários livres sugeridos.'
          : err.code === 'P0001'
            ? err.hint === 'agenda_bloqueada' && !exception
              ? `${err.message} Para marcar mesmo assim, ative a opção “Exceção”.`
              : err.message!
            : err.code === 'PGRST204' || err.message?.includes('is_exception')
              ? 'A opção “Exceção” ainda não está ativa no banco. Rode no Supabase a atualização “appointment_exception” do arquivo setup-completo.sql e tente de novo.'
              : 'Não foi possível salvar. Tente novamente.',
      );
    } finally {
      setSaving(false);
    }
  }

  const activeServices = (services.data ?? []).filter((s) => s.active || serviceIds.includes(s.id));
  const totalMinutes = selected.reduce((t, s) => t + s.duration_minutes, 0);
  const totalCents = selected.reduce((t, s) => t + s.price_cents, 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      persistent
      size="lg"
      title={editing ? 'Editar ou reagendar' : 'Novo atendimento'}
      description={editing ? `Código ${appointment!.code}` : 'Cadastre um horário manualmente na agenda.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button loading={saving} onClick={save} icon={<CalendarCheck2 />}>
            {editing ? 'Salvar alterações' : 'Agendar'}
          </Button>
        </>
      }
    >
      <div className="stack">
        {error && <Callout tone="danger">{error}</Callout>}
        <ClientPicker value={clientId} onChange={setClientId} error={touched && !clientId ? 'Escolha a cliente.' : null} />
        <div className="field" role="group" aria-labelledby="appt-services-label">
          <span className="field-label" id="appt-services-label">
            Serviços <span className="optional">(marque um ou mais)</span>
          </span>
          {services.isLoading ? (
            <Spinner />
          ) : (
            <div className="service-checks">
              {activeServices.map((s) => (
                <Checkbox key={s.id} checked={serviceIds.includes(s.id)} onChange={(on) => toggleService(s.id, on)}>
                  <strong>{s.name}</strong>
                  {!s.active ? ' (inativo)' : ''}
                  <span className="service-check-meta">
                    {SERVICE_TYPE_LABEL[s.type]} · {formatDuration(s.duration_minutes)} · {formatMoney(s.price_cents)}
                  </span>
                </Checkbox>
              ))}
            </div>
          )}
          {touched && !selected.length ? (
            <span className="field-error" role="alert">Escolha pelo menos um serviço.</span>
          ) : selected.length > 1 ? (
            <span className="field-hint">
              {selected.length} serviços · {formatDuration(totalMinutes)} · {formatMoney(totalCents)}. Duração e valor
              foram somados — ajuste abaixo se precisar.
              {totalMinutes > MAX_DURATION ? ` A duração máxima de um atendimento é ${formatDuration(MAX_DURATION)}.` : ''}
            </span>
          ) : null}
        </div>
        <div className="form-grid">
          <TextInput label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <TextInput label="Horário" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} error={touched && !time ? 'Informe o horário.' : null} />
          <TextInput
            label="Duração (minutos)"
            type="number"
            inputMode="numeric"
            min={5}
            max={600}
            step={5}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          />
          <MoneyInput label="Valor (R$)" cents={price} onChange={setPrice} />
        </div>

        <div className={`exception-toggle ${exception ? 'on' : ''}`}>
          <Switch
            checked={exception}
            onChange={setException}
            label="Exceção: atender fora do expediente"
            description="Para um dia de folga ou um horário fora do normal. Só não deixa marcar por cima de outra cliente."
          />
        </div>

        {validDate && (exception || primaryId) && (
          <div className="field">
            <span className="field-label">
              {exception
                ? `Horários sem outra cliente em ${fmt(spToDate(date, '12:00'), 'dd/MM')} (${hhmm(EXCEPTION_FROM)} às ${hhmm(EXCEPTION_TO)})`
                : `Horários livres em ${fmt(spToDate(date, '12:00'), 'dd/MM')}`}
            </span>
            {exception ? (
              dayAppts.isLoading ? (
                <Spinner />
              ) : exceptionSlots.length ? (
                <div className="slot-suggest">
                  {exceptionSlots.map((t) => (
                    <button key={t} type="button" aria-pressed={t === time} onClick={() => setTime(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="field-hint">O dia está todo ocupado por outros atendimentos.</span>
              )
            ) : suggestions.isLoading ? (
              <Spinner />
            ) : suggestions.data?.length ? (
              <div className="slot-suggest">
                {suggestions.data.map((t) => (
                  <button key={t} type="button" aria-pressed={t === time} onClick={() => setTime(t)}>
                    {t}
                  </button>
                ))}
              </div>
            ) : (
              <span className="field-hint">
                Sem horários livres dentro do expediente neste dia. Vai atender mesmo assim?{' '}
                <button type="button" className="link" onClick={() => setException(true)}>Ativar exceção</button>
              </span>
            )}
          </div>
        )}

        {conflictText ? (
          <Callout tone="danger">{conflictText}</Callout>
        ) : active && outsideReason ? (
          exception ? (
            <Callout tone="accent">
              {outsideReason} Como é uma <strong>exceção</strong>, o atendimento será marcado mesmo assim.
            </Callout>
          ) : (
            <Callout tone="warning">
              {outsideReason}{' '}
              <button type="button" className="link" onClick={() => setException(true)}>
                Marcar como exceção
              </button>{' '}
              para agendar mesmo assim.
            </Callout>
          )
        ) : null}

        <SelectInput label="Status" value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </SelectInput>
        <TextArea
          label="Observações internas"
          optional
          hint="Visíveis somente no painel."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
    </Modal>
  );
}
