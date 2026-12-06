import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck2 } from 'lucide-react';
import { db } from '@/lib/supabase';
import { dateKey, formatDuration, formatMoney, formatTime, spToDate, STATUS_LABEL, todayKey, SERVICE_TYPE_LABEL, fmt } from '@/lib/format';
import type { Appointment, AppointmentStatus, Service } from '@/lib/types';
import { unwrap, useInvalidate, useServices } from '../api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Checkbox, MoneyInput, SelectInput, TextArea, TextInput } from '@/components/ui/Field';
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
      pendingInit.current = 'edit';
    } else {
      setClientId(defaults?.clientId ?? null);
      setServiceIds(defaults?.serviceId ? [defaults.serviceId] : []);
      setDate(defaults?.date ?? todayKey());
      setTime(defaults?.time ?? '');
      setStatus('confirmado');
      setNotes('');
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

  const suggestions = useQuery({
    queryKey: ['admin-slots', primaryId, date, appointment?.id, duration],
    enabled: open && !!primaryId && !!date && duration > 0,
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

  const outside = useMemo(
    () => !!time && !!suggestions.data && !suggestions.isFetching && !suggestions.data.includes(time),
    [time, suggestions.data, suggestions.isFetching],
  );

  async function save() {
    setTouched(true);
    if (!clientId || !selected.length || !date || !time || !duration) {
      setError('Preencha cliente, serviço, data e horário.');
      return;
    }
    setSaving(true);
    setError(null);
    const starts = spToDate(date, time).toISOString();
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
      const err = e as { message?: string; code?: string };
      setError(
        err.code === 'P0001' || err.code === '23P01'
          ? err.code === '23P01'
            ? 'Esse horário se sobrepõe a outro atendimento. Escolha um dos horários livres sugeridos.'
            : err.message!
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

        {primaryId && date && (
          <div className="field">
            <span className="field-label">Horários livres em {fmt(spToDate(date, '12:00'), "dd/MM")}</span>
            {suggestions.isLoading ? (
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
              <span className="field-hint">Sem horários livres dentro do expediente neste dia.</span>
            )}
            {outside && (
              <span className="field-hint" style={{ color: 'var(--warning)' }}>
                Horário fora da grade livre (expediente, pausa ou intervalo). Você ainda pode salvar se não houver conflito.
              </span>
            )}
          </div>
        )}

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
