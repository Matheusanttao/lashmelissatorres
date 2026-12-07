import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('SEU-PROJETO'));

const REMEMBER_KEY = 'lash-lembrar-login';

/** Opção "Lembrar meus dados" do login (ligada por padrão). */
export function getRememberLogin(): boolean {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setRememberLogin(on: boolean) {
  try {
    localStorage.setItem(REMEMBER_KEY, on ? '1' : '0');
  } catch {
    /* armazenamento indisponível: segue com o padrão */
  }
}

/**
 * Guarda a sessão no localStorage (continua conectada) ou, se a opção
 * "Lembrar meus dados" estiver desligada, no sessionStorage (sai ao fechar
 * o navegador). O code-verifier fica sempre no localStorage para que links
 * enviados por e-mail funcionem mesmo abertos em outra aba.
 */
const authStorage = {
  getItem: (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    const persistent = key.endsWith('-code-verifier') || getRememberLogin();
    (persistent ? localStorage : sessionStorage).setItem(key, value);
    (persistent ? sessionStorage : localStorage).removeItem(key);
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

/**
 * Cliente público do Supabase. Usa apenas a chave "anon": todas as
 * permissões reais são decididas no banco pelas políticas de RLS.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage },
    })
  : null;

export function db(): SupabaseClient {
  if (!supabase) {
    throw new Error('O Supabase ainda não foi configurado. Preencha o arquivo .env.local (veja o README).');
  }
  return supabase;
}
