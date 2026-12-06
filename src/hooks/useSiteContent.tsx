import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { applyBrandColors, isDemoContent, mergeContent, type SiteContent } from '@/lib/content';
import type { PublicWorkingHours } from '@/lib/types';
import { useAuth } from './useAuth';

interface SiteContentState {
  content: SiteContent;
  /** Conteúdo ainda não cadastrado: exibindo textos de demonstração. */
  isDemo: boolean;
  /** Administradora visualizando o rascunho antes de publicar. */
  preview: boolean;
  autoApprove: boolean;
  maxAdvanceDays: number;
  workingHours: PublicWorkingHours[];
  /** Ainda sem o conteúdo publicado (nem da última visita): o site espera. */
  loading: boolean;
  /** O banco não respondeu e não há conteúdo guardado para mostrar. */
  failed: boolean;
  retrying: boolean;
  retry: () => void;
  error: unknown;
}

const PREVIEW_KEY = 'lash-preview';
/** Último conteúdo publicado, guardado no navegador para abrir o site já com ele. */
const CACHE_KEY = 'lash-site-content';

function readCachedContent(): PublicPayload | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as PublicPayload) : undefined;
  } catch {
    return undefined;
  }
}

function writeCachedContent(data: PublicPayload) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* sem armazenamento (modo privado, cota cheia): segue sem guardar */
  }
}

export function isPreviewRequested(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('preview') === '1') sessionStorage.setItem(PREVIEW_KEY, '1');
    return sessionStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

export function exitPreview() {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* sem armazenamento: nada a limpar */
  }
}

interface PublicPayload {
  content: unknown;
  auto_approve: boolean;
  max_advance_days: number;
  working_hours: PublicWorkingHours[];
}

const Ctx = createContext<SiteContentState | null>(null);

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const preview = isAdmin && isPreviewRequested();

  const published = useQuery({
    queryKey: ['site-content'],
    enabled: !!supabase,
    staleTime: 30_000,
    // Abre com o conteúdo da última visita e atualiza em seguida (data 0 = já velho).
    initialData: supabase ? readCachedContent : undefined,
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const { data, error } = await supabase!.rpc('get_site_content');
      if (error) throw error;
      writeCachedContent(data as PublicPayload);
      return data as PublicPayload;
    },
  });

  const draft = useQuery({
    queryKey: ['site-content-draft'],
    enabled: !!supabase && preview,
    queryFn: async () => {
      const { data, error } = await supabase!.from('site_content').select('draft').eq('id', 1).single();
      if (error) throw error;
      return data.draft as unknown;
    },
  });

  const raw = preview ? draft.data : published.data?.content;
  const loading = !!supabase && (published.isLoading || (preview && draft.isLoading));
  const failed = !!supabase && !published.data && published.isError;
  const { refetch, isFetching } = published;

  const value = useMemo<SiteContentState>(
    () => ({
      content: mergeContent(raw),
      // Carregando ou com erro não é "demonstração": o aviso só vale para conteúdo vazio de verdade.
      isDemo: !loading && !failed && isDemoContent(raw),
      preview,
      autoApprove: published.data?.auto_approve ?? false,
      maxAdvanceDays: published.data?.max_advance_days ?? 60,
      workingHours: published.data?.working_hours ?? [],
      loading,
      failed,
      retrying: isFetching,
      retry: () => void refetch(),
      error: published.error,
    }),
    [raw, preview, published.data, loading, failed, isFetching, refetch, published.error],
  );

  useEffect(() => {
    applyBrandColors(value.content.colors);
  }, [value.content.colors]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSiteContent(): SiteContentState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSiteContent fora do provider');
  return ctx;
}

/** Título da aba: "Serviços e preços · Nome do estúdio". */
export function usePageTitle(page?: string) {
  const { content, loading } = useSiteContent();
  useEffect(() => {
    if (loading) return;
    document.title = page ? `${page} · ${content.studioName}` : content.studioName;
  }, [page, content.studioName, loading]);
}
