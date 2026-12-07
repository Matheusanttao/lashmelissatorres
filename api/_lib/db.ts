import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Erro de configuração (variável de ambiente faltando): a função responde 500 com a mensagem. */
export class ConfigError extends Error {}

/**
 * Cliente do Supabase com a chave service_role. Só existe no servidor
 * (funções em /api): a variável NÃO tem prefixo VITE_, então nunca vai
 * para o navegador. Ignora o RLS, por isso só é usada para ler o que o
 * e-mail precisa e registrar os avisos enviados.
 */
export function adminDb(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || url.includes('SEU-PROJETO') || !key) {
    throw new ConfigError('Configure VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type NotificationKind = 'novo_agendamento' | 'resumo_dia';

/**
 * Reserva o envio de um aviso. Devolve false se ele já foi enviado antes
 * (a chave primária kind + ref impede duplicados, mesmo com chamadas simultâneas).
 */
export async function claimNotification(db: SupabaseClient, kind: NotificationKind, ref: string): Promise<boolean> {
  const { error } = await db.from('email_notifications').insert({ kind, ref });
  if (!error) return true;
  if (error.code === '23505') return false;
  throw new Error(error.message);
}

/** Desfaz a reserva quando o e-mail falha, para que um novo envio seja possível. */
export async function releaseNotification(db: SupabaseClient, kind: NotificationKind, ref: string): Promise<void> {
  await db.from('email_notifications').delete().match({ kind, ref });
}

export interface StudioInfo {
  name: string;
  reminderTemplate: string;
}

const DEFAULT_REMINDER =
  'Oi, {nome}! Passando para lembrar do seu horário de {servico} em {data} às {hora}. Venha sem maquiagem nos olhos, combinado? Te espero com carinho.';

/** Nome publicado do estúdio e a mensagem de lembrete configurada no painel. */
export async function studioInfo(db: SupabaseClient): Promise<StudioInfo> {
  const [content, settings] = await Promise.all([
    db.from('site_content').select('published').eq('id', 1).maybeSingle(),
    db.from('booking_settings').select('msg_reminder').eq('id', 1).maybeSingle(),
  ]);
  const published = (content.data?.published ?? {}) as { studioName?: unknown };
  const name = typeof published.studioName === 'string' && published.studioName.trim() ? published.studioName.trim() : 'Studio';
  const reminderTemplate = (settings.data?.msg_reminder as string | null)?.trim() || DEFAULT_REMINDER;
  return { name, reminderTemplate };
}

/** Endereço público do site, para os links do e-mail (SITE_URL ou o domínio de produção da Vercel). */
export function siteUrl(): string | null {
  const explicit = process.env.SITE_URL?.trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercel ? `https://${vercel}` : null;
}
