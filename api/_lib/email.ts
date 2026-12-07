import nodemailer from 'nodemailer';
import { ConfigError } from './db.js';

// ---------- Envio (SMTP) -----------------------------------------------

function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, ''); // senha de app do Gmail vem com espaços
  const to = process.env.EMAIL_TO?.trim();
  if (!host || !user || !pass || !to) {
    throw new ConfigError('Configure SMTP_HOST, SMTP_USER, SMTP_PASS e EMAIL_TO nas variáveis de ambiente.');
  }
  const port = Number(process.env.SMTP_PORT || 465);
  return { host, port, user, pass, to, from: process.env.EMAIL_FROM?.trim() || null };
}

export interface EmailMessage {
  subject: string;
  html: string;
  text: string;
}

/** Envia um e-mail para a profissional (EMAIL_TO; aceita vários separados por vírgula). */
export async function sendEmail(msg: EmailMessage, senderName: string): Promise<void> {
  const cfg = smtpConfig();
  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });
  await transport.sendMail({
    from: cfg.from || { name: senderName, address: cfg.user },
    to: cfg.to,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
  });
}

// ---------- Formatação (fuso de São Paulo) ----------------------------

export const TZ = 'America/Sao_Paulo';

const timeFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const longDateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const shortDateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 14:30 */
export const formatTime = (iso: string | Date) => timeFmt.format(new Date(iso));
/** terça-feira, 8 de dezembro */
export const formatLongDate = (iso: string | Date) => longDateFmt.format(new Date(iso));
/** 08/12 */
export const formatShortDate = (iso: string | Date) => shortDateFmt.format(new Date(iso));
/** 2026-12-08 (data no fuso de São Paulo) */
export const dateKey = (d: string | Date = new Date()) => keyFmt.format(new Date(d));

export function formatPrice(cents: number, isFrom: boolean): string {
  const value = brl.format((cents ?? 0) / 100);
  return isFrom ? `a partir de ${value}` : value;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** (11) 98888-7777 */
export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

export function whatsappLink(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.length >= 10 && digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

export const STATUS_LABEL: Record<string, string> = {
  pendente: 'Aguardando confirmação',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
  nao_compareceu: 'Não compareceu',
};

// ---------- HTML ------------------------------------------------------

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const ACCENT = '#9c4a5f';

export function button(href: string, label: string, variant: 'primary' | 'ghost' = 'primary'): string {
  const style =
    variant === 'primary'
      ? `background:${ACCENT};color:#ffffff;border:1px solid ${ACCENT};`
      : `background:#ffffff;color:${ACCENT};border:1px solid ${ACCENT};`;
  return `<a href="${esc(href)}" style="${style}display:inline-block;padding:10px 18px;border-radius:999px;font-weight:600;font-size:14px;text-decoration:none;margin:4px 8px 4px 0">${esc(label)}</a>`;
}

/** Moldura comum dos e-mails (tabelas e estilos inline, compatível com Gmail/Outlook). */
export function layout(opts: { preheader: string; title: string; body: string; footer: string }): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:#f6f1f2;font-family:Arial,Helvetica,sans-serif;color:#2b2326">
<div style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1f2;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #eadde1">
<tr><td style="padding:24px 24px 8px">
<h1 style="margin:0 0 4px;font-size:20px;line-height:1.3;color:#2b2326">${esc(opts.title)}</h1>
</td></tr>
<tr><td style="padding:8px 24px 24px;font-size:15px;line-height:1.5">${opts.body}</td></tr>
<tr><td style="padding:16px 24px;background:#faf6f7;border-top:1px solid #eadde1;font-size:12px;color:#7a6b70">${esc(opts.footer)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Linha "rótulo: valor" usada nos detalhes. `valueHtml` já deve estar escapado. */
export function row(label: string, valueHtml: string): string {
  return `<tr><td style="padding:6px 12px 6px 0;color:#7a6b70;font-size:13px;white-space:nowrap;vertical-align:top">${esc(label)}</td><td style="padding:6px 0;font-size:15px;vertical-align:top">${valueHtml}</td></tr>`;
}
