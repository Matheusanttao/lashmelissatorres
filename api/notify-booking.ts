import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb, claimNotification, ConfigError, releaseNotification, siteUrl, studioInfo, type StudioInfo } from './_lib/db.js';
import {
  button,
  dateKey,
  esc,
  formatLongDate,
  formatPhone,
  formatPrice,
  formatShortDate,
  formatTime,
  layout,
  row,
  sendEmail,
  STATUS_LABEL,
  whatsappLink,
  type EmailMessage,
} from './_lib/email.js';

/**
 * E-mail para a profissional a cada agendamento feito pelo site.
 *
 * O site chama POST /api/notify-booking { code } logo depois que a função
 * request_booking dá certo. Os dados vêm do banco (nunca do navegador) e
 * só seguem quando:
 *   - o agendamento foi feito pelo site há menos de 1 hora;
 *   - ainda não houve aviso para ele (tabela email_notifications).
 * Assim, repetir a chamada não gera e-mails extras.
 */

const MAX_AGE_MS = 60 * 60 * 1000;

interface BookingRow {
  id: string;
  code: string;
  status: string;
  source: string;
  created_at: string;
  starts_at: string;
  ends_at: string;
  service_name: string;
  price_cents: number;
  price_is_from: boolean;
  client_message: string | null;
  client: { name: string; whatsapp: string; email: string | null } | null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const code = String((body as { code?: unknown } | null)?.code ?? '').trim().toUpperCase();
  if (!/^[0-9A-F]{10}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Código inválido.' });
  }

  try {
    const db = adminDb();
    const { data, error } = await db
      .from('appointments')
      .select(
        'id, code, status, source, created_at, starts_at, ends_at, service_name, price_cents, price_is_from, client_message, client:clients(name, whatsapp, email)',
      )
      .eq('code', code)
      .maybeSingle();
    if (error) throw new Error(error.message);

    const booking = data as unknown as BookingRow | null;
    if (!booking || booking.source !== 'site' || Date.now() - new Date(booking.created_at).getTime() > MAX_AGE_MS) {
      return res.status(404).json({ ok: false, error: 'Agendamento não encontrado.' });
    }

    if (!(await claimNotification(db, 'novo_agendamento', booking.id))) {
      return res.status(200).json({ ok: true, sent: false, reason: 'Aviso já enviado.' });
    }

    try {
      const studio = await studioInfo(db);
      await sendEmail(buildEmail(booking, studio), studio.name);
    } catch (e) {
      await releaseNotification(db, 'novo_agendamento', booking.id);
      throw e;
    }

    return res.status(200).json({ ok: true, sent: true });
  } catch (e) {
    console.error('[notify-booking]', e);
    const message = e instanceof ConfigError ? e.message : 'Falha ao enviar o aviso por e-mail.';
    return res.status(500).json({ ok: false, error: message });
  }
}

function buildEmail(b: BookingRow, studio: StudioInfo): EmailMessage {
  const name = b.client?.name ?? 'Cliente';
  const phone = b.client?.whatsapp ?? '';
  const email = b.client?.email ?? '';
  const pending = b.status === 'pendente';
  const when = formatLongDate(b.starts_at);
  const hours = `${formatTime(b.starts_at)} às ${formatTime(b.ends_at)}`;
  const price = formatPrice(b.price_cents, b.price_is_from);
  const site = siteUrl();
  const agendaUrl = site ? `${site}/admin/agenda?view=dia&data=${dateKey(b.starts_at)}` : null;

  const subject = `${pending ? 'Nova solicitação' : 'Novo agendamento'}: ${name} — ${formatShortDate(b.starts_at)} às ${formatTime(b.starts_at)}`;
  const intro = pending
    ? 'Uma cliente pediu um horário pelo site. Ele está <strong>aguardando sua confirmação</strong> no painel.'
    : 'Uma cliente marcou pelo site e o horário já foi <strong>confirmado automaticamente</strong>.';

  const details = [
    row('Cliente', `<strong>${esc(name)}</strong>`),
    phone ? row('WhatsApp', `<a href="${esc(whatsappLink(phone))}" style="color:#9c4a5f">${esc(formatPhone(phone))}</a>`) : '',
    email ? row('E-mail', `<a href="mailto:${esc(email)}" style="color:#9c4a5f">${esc(email)}</a>`) : '',
    row('Serviço', esc(b.service_name)),
    row('Data', esc(when)),
    row('Horário', esc(hours)),
    row('Valor', esc(price)),
    row('Situação', esc(STATUS_LABEL[b.status] ?? b.status)),
    row('Código', `<span style="font-family:monospace">${esc(b.code)}</span>`),
  ].join('');

  const message = b.client_message
    ? `<p style="margin:20px 0 6px;font-size:13px;color:#7a6b70">Mensagem da cliente</p>
       <div style="padding:12px 14px;background:#faf6f7;border-left:3px solid #9c4a5f;border-radius:8px;white-space:pre-wrap">${esc(b.client_message)}</div>`
    : '';

  const actions = [
    agendaUrl ? button(agendaUrl, pending ? 'Confirmar no painel' : 'Abrir na agenda') : '',
    phone ? button(whatsappLink(phone), 'Chamar no WhatsApp', agendaUrl ? 'ghost' : 'primary') : '',
  ].join('');

  const html = layout({
    preheader: `${name} · ${b.service_name} · ${formatShortDate(b.starts_at)} às ${formatTime(b.starts_at)}`,
    title: pending ? 'Nova solicitação de agendamento' : 'Novo agendamento confirmado',
    body: `<p style="margin:0 0 16px">${intro}</p>
      <table role="presentation" cellpadding="0" cellspacing="0">${details}</table>
      ${message}
      ${actions ? `<div style="margin-top:20px">${actions}</div>` : ''}`,
    footer: `Aviso automático do site ${studio.name}. Você recebe este e-mail a cada agendamento feito pelo site.`,
  });

  const text = [
    pending ? 'Nova solicitação de agendamento (aguardando sua confirmação no painel)' : 'Novo agendamento confirmado automaticamente',
    '',
    `Cliente: ${name}`,
    phone ? `WhatsApp: ${formatPhone(phone)} (${whatsappLink(phone)})` : null,
    email ? `E-mail: ${email}` : null,
    `Serviço: ${b.service_name}`,
    `Data: ${when}`,
    `Horário: ${hours}`,
    `Valor: ${price}`,
    `Código: ${b.code}`,
    b.client_message ? `\nMensagem da cliente:\n${b.client_message}` : null,
    agendaUrl ? `\nAbrir na agenda: ${agendaUrl}` : null,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { subject, html, text };
}
