import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fromZonedTime } from 'date-fns-tz';
import { adminDb, claimNotification, ConfigError, releaseNotification, siteUrl, studioInfo, type StudioInfo } from './_lib/db.js';
import {
  ACCENT,
  button,
  dateKey,
  esc,
  fillTemplate,
  firstName,
  formatLongDate,
  formatPhone,
  formatPrice,
  formatShortDate,
  formatTime,
  layout,
  sendEmail,
  TZ,
  whatsappLink,
  type EmailMessage,
} from './_lib/email.js';

/**
 * Resumo da véspera (Vercel Cron, ver vercel.json): manda para a
 * profissional a lista de clientes do dia seguinte, com link pronto de
 * lembrete no WhatsApp para cada uma.
 *
 * - Só envia se houver atendimento (pendente ou confirmado) no dia seguinte.
 * - Cada dia é avisado uma única vez (tabela email_notifications).
 * - Exige Authorization: Bearer <CRON_SECRET> (o Cron da Vercel envia sozinho).
 *
 * Teste manual (com o mesmo cabeçalho):
 *   GET /api/daily-summary?data=2026-12-08&force=1
 *   data  = dia dos atendimentos (padrão: amanhã)
 *   force = envia de novo mesmo que já tenha sido enviado
 */

interface DayRow {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  service_name: string;
  price_cents: number;
  price_is_from: boolean;
  client_message: string | null;
  internal_notes: string | null;
  client: { name: string; whatsapp: string } | null;
}

function addDays(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(500).json({ ok: false, error: 'Configure CRON_SECRET nas variáveis de ambiente.' });
  }
  if ((req.headers.authorization ?? '') !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const requested = typeof req.query.data === 'string' ? req.query.data : '';
  if (requested && !/^\d{4}-\d{2}-\d{2}$/.test(requested)) {
    return res.status(400).json({ ok: false, error: 'Use data=AAAA-MM-DD.' });
  }
  const day = requested || addDays(dateKey(), 1);
  const force = req.query.force === '1';

  try {
    const db = adminDb();

    // Limpeza: o registro só precisa existir enquanto a data ainda importa.
    await db.from('email_notifications').delete().lt('sent_at', new Date(Date.now() - 90 * 864e5).toISOString());

    const from = fromZonedTime(`${day}T00:00:00`, TZ).toISOString();
    const to = fromZonedTime(`${addDays(day, 1)}T00:00:00`, TZ).toISOString();
    const { data, error } = await db
      .from('appointments')
      .select(
        'id, starts_at, ends_at, status, service_name, price_cents, price_is_from, client_message, internal_notes, client:clients(name, whatsapp)',
      )
      .gte('starts_at', from)
      .lt('starts_at', to)
      .in('status', ['pendente', 'confirmado'])
      .order('starts_at');
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as unknown as DayRow[];
    if (!rows.length) {
      return res.status(200).json({ ok: true, day, sent: false, reason: 'Nenhum atendimento neste dia.' });
    }

    if (force) await releaseNotification(db, 'resumo_dia', day);
    if (!(await claimNotification(db, 'resumo_dia', day))) {
      return res.status(200).json({ ok: true, day, sent: false, reason: 'Resumo deste dia já enviado.' });
    }

    try {
      const studio = await studioInfo(db);
      await sendEmail(buildEmail(day, rows, studio), studio.name);
    } catch (e) {
      await releaseNotification(db, 'resumo_dia', day);
      throw e;
    }

    return res.status(200).json({ ok: true, day, sent: true, count: rows.length });
  } catch (e) {
    console.error('[daily-summary]', e);
    const message = e instanceof ConfigError ? e.message : e instanceof Error ? e.message : 'Falha ao enviar o resumo.';
    return res.status(500).json({ ok: false, error: message });
  }
}

function buildEmail(day: string, rows: DayRow[], studio: StudioInfo): EmailMessage {
  // Meio-dia evita qualquer dúvida de fuso ao formatar só a data.
  const noon = fromZonedTime(`${day}T12:00:00`, TZ);
  const longDate = formatLongDate(noon);
  const isTomorrow = day === addDays(dateKey(), 1);
  const dayLabel = isTomorrow ? 'Amanhã' : longDate.charAt(0).toUpperCase() + longDate.slice(1);
  const count = rows.length;
  const countLabel = `${count} ${count === 1 ? 'atendimento' : 'atendimentos'}`;
  const pending = rows.filter((r) => r.status === 'pendente').length;
  const total = rows.reduce((sum, r) => sum + (r.price_cents ?? 0), 0);
  const anyFrom = rows.some((r) => r.price_is_from);
  const site = siteUrl();
  const agendaUrl = site ? `${site}/admin/agenda?view=dia&data=${day}` : null;

  const subject = `${dayLabel} (${formatShortDate(noon)}): ${countLabel}${pending ? ` · ${pending} a confirmar` : ''}`;

  const reminder = (r: DayRow) =>
    r.client
      ? whatsappLink(
          r.client.whatsapp,
          fillTemplate(studio.reminderTemplate, {
            nome: firstName(r.client.name),
            estudio: studio.name,
            servico: r.service_name,
            data: formatLongDate(r.starts_at),
            hora: formatTime(r.starts_at),
          }),
        )
      : null;

  const cards = rows
    .map((r) => {
      const link = reminder(r);
      const badge =
        r.status === 'pendente'
          ? ` <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#fff4e0;color:#8a5a00;font-size:12px;font-weight:600">a confirmar</span>`
          : '';
      return `<tr><td style="padding:14px 0;border-top:1px solid #eadde1">
        <div style="font-size:17px;font-weight:700;color:${ACCENT}">${esc(formatTime(r.starts_at))} – ${esc(formatTime(r.ends_at))}${badge}</div>
        <div style="margin-top:2px;font-size:15px"><strong>${esc(r.client?.name ?? 'Cliente')}</strong> · ${esc(r.service_name)}</div>
        <div style="margin-top:2px;font-size:13px;color:#7a6b70">${r.client ? `${esc(formatPhone(r.client.whatsapp))} · ` : ''}${esc(formatPrice(r.price_cents, r.price_is_from))}</div>
        ${r.client_message ? `<div style="margin-top:6px;font-size:13px"><span style="color:#7a6b70">Mensagem da cliente:</span> ${esc(r.client_message)}</div>` : ''}
        ${r.internal_notes ? `<div style="margin-top:4px;font-size:13px"><span style="color:#7a6b70">Sua anotação:</span> ${esc(r.internal_notes)}</div>` : ''}
        ${link ? `<div style="margin-top:8px"><a href="${esc(link)}" style="color:${ACCENT};font-size:14px;font-weight:600">Enviar lembrete no WhatsApp →</a></div>` : ''}
      </td></tr>`;
    })
    .join('');

  const pendingNote = pending
    ? `<div style="margin:0 0 16px;padding:10px 14px;background:#fff4e0;border-radius:8px;color:#8a5a00;font-size:14px">${pending === 1 ? '1 horário ainda está' : `${pending} horários ainda estão`} aguardando sua confirmação.</div>`
    : '';

  const totalLabel = `${anyFrom ? 'a partir de ' : ''}${formatPrice(total, false)}`;

  const html = layout({
    preheader: `${countLabel} em ${longDate}`,
    title: `${dayLabel}: ${countLabel}`,
    body: `<p style="margin:0 0 16px">Estes são os atendimentos de <strong>${esc(longDate)}</strong>.</p>
      ${pendingNote}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cards}</table>
      <p style="margin:12px 0 0;padding-top:12px;border-top:1px solid #eadde1;font-size:14px;color:#7a6b70">Previsto no dia: <strong style="color:#2b2326">${esc(totalLabel)}</strong></p>
      ${agendaUrl ? `<div style="margin-top:20px">${button(agendaUrl, 'Abrir a agenda do dia')}</div>` : ''}`,
    footer: `Resumo automático enviado na véspera pelo site ${studio.name}.`,
  });

  const text = [
    `${dayLabel} (${longDate}): ${countLabel}`,
    pending ? `${pending} aguardando confirmação.` : '',
    '',
    ...rows.map((r) =>
      [
        `${formatTime(r.starts_at)}–${formatTime(r.ends_at)}  ${r.client?.name ?? 'Cliente'} · ${r.service_name}${r.status === 'pendente' ? ' (a confirmar)' : ''}`,
        r.client ? `  WhatsApp: ${formatPhone(r.client.whatsapp)}` : '',
        r.client_message ? `  Mensagem da cliente: ${r.client_message}` : '',
        r.internal_notes ? `  Sua anotação: ${r.internal_notes}` : '',
        reminder(r) ? `  Lembrete: ${reminder(r)}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    '',
    `Previsto no dia: ${totalLabel}`,
    agendaUrl ? `Agenda: ${agendaUrl}` : '',
  ]
    .filter((l, i, all) => l !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n');

  return { subject, html, text };
}
