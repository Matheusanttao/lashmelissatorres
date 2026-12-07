import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type SVGProps } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, Eye, Heart, Info, Menu, RotateCw, X } from 'lucide-react';
import { useSiteContent, exitPreview, usePageTitle } from '@/hooks/useSiteContent';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { instagramUrl } from '@/lib/content';
import { whatsappLink } from '@/lib/whatsapp';
import { normalizePhone } from '@/lib/format';
import { InstagramIcon, Monogram } from '@/components/ui/Brand';
import { Button } from '@/components/ui/Button';
import { BrandMark, PalmLeaf, Pill, Swirls, Wave } from './home/kit';

type NavItem = { to: string; label: string; accent?: boolean };

/** Menu principal, na ordem do print. "Calendário" leva ao agendamento e fica em rosé. */
const NAV: NavItem[] = [
  { to: '/', label: 'Início' },
  { to: '/servicos', label: 'Serviços' },
  { to: '/#sobre', label: 'Sobre mim' },
  { to: '/#contato', label: 'Contato' },
  { to: '/agendar', label: 'Calendário', accent: true },
];

/** Páginas que não cabem no cabeçalho: aparecem no menu do celular e no rodapé. */
const MORE_NAV: NavItem[] = [
  { to: '/galeria', label: 'Galeria' },
  { to: '/cuidados', label: 'Cuidados' },
];

/** Âncoras da página inicial que têm link no menu. */
const HOME_ANCHORS = NAV.filter((n) => n.to.startsWith('/#')).map((n) => n.to.slice(1));

/**
 * Item ativo do menu. Os links com âncora (/#sobre) só ficam ativos com a
 * âncora na barra de endereço; "Início" fica ativo no resto da página inicial.
 */
function isNavActive(to: string, pathname: string, hash: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  const [target, anchor] = to.split('#');
  if (anchor) return path === '/' && hash === `#${anchor}`;
  if (target === '/') return path === '/' && !HOME_ANCHORS.includes(hash);
  return path === target || path.startsWith(`${target}/`);
}

/** Ícone do WhatsApp em traço (o lucide não tem). */
function WhatsAppIcon({ size = 22, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      <path d="M3.5 20.5l1.3-4.1A8.5 8.5 0 1 1 8 19.5l-4.5 1Z" />
      <path d="M9 8.6c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.7l-.5.6c-.1.2-.1.4 0 .6.6 1.1 1.5 2 2.6 2.6.2.1.4.1.6 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.6-.6.8-.6.3-1.3.4-2 .2-2.5-.7-4.6-2.8-5.3-5.3-.2-.7-.1-1.4.2-2Z" />
    </svg>
  );
}

export const WHATSAPP_GREETING = 'Olá! Vim pelo site e gostaria de agendar um horário.';

const PAGE_TITLES: Record<string, string> = {
  '/servicos': 'Serviços e preços',
  '/galeria': 'Galeria',
  '/cuidados': 'Cuidados e dúvidas',
  '/agendar': 'Agendar horário',
};

function pageTitle(pathname: string): string | undefined {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return undefined;
  if (path.startsWith('/agendamento/')) return 'Seu agendamento';
  return PAGE_TITLES[path] ?? 'Página não encontrada';
}

const SCHEMA_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Dados estruturados (schema.org) para o Google mostrar nome, endereço,
 * telefone e horários do estúdio. Só com conteúdo publicado de verdade.
 */
function StructuredData() {
  const { content, isDemo, preview, workingHours, loading } = useSiteContent();
  const enabled = isSupabaseConfigured && !isDemo && !preview && !loading;

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (enabled && meta && content.heroText) meta.content = content.heroText.slice(0, 300);
    if (!enabled) return;
    const c = content.contact;
    const data: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'BeautySalon',
      name: content.studioName,
      description: content.heroText || content.tagline,
      url: window.location.origin,
    };
    const image = content.heroImage || content.logo;
    if (image) data.image = image;
    if (c.whatsapp) data.telephone = `+55${normalizePhone(c.whatsapp)}`;
    if (c.email) data.email = c.email;
    if (c.address) data.address = { '@type': 'PostalAddress', streetAddress: c.address, addressLocality: c.city || undefined, addressCountry: 'BR' };
    if (c.mapsUrl) data.hasMap = c.mapsUrl;
    if (c.instagram) data.sameAs = [instagramUrl(c.instagram)];
    const open = workingHours.filter((h) => h.is_working);
    if (open.length) {
      data.openingHoursSpecification = open.map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: `https://schema.org/${SCHEMA_DAYS[h.weekday]}`,
        opens: h.start_time,
        closes: h.end_time,
      }));
    }
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.text = JSON.stringify(data);
    document.head.appendChild(el);
    return () => el.remove();
  }, [enabled, content, workingHours]);

  return null;
}

function DemoBar() {
  const { isDemo } = useSiteContent();
  const { isAdmin } = useAuth();
  if (!isSupabaseConfigured || !isDemo) return null;
  return (
    <div className="demo-bar" role="note">
      <Info aria-hidden />
      <span>
        <strong>Conteúdo de demonstração.</strong> Nome, textos e contatos são exemplos e serão substituídos quando o
        estúdio publicar suas informações.
      </span>
      {isAdmin && <Link to="/admin/conteudo" className="link">Editar agora</Link>}
    </div>
  );
}

function PreviewBar() {
  const { preview } = useSiteContent();
  if (!preview) return null;
  return (
    <div className="preview-bar" role="note">
      <Eye aria-hidden />
      <span>Pré-visualização do rascunho — visitantes ainda veem a versão publicada.</span>
      <Link to="/admin/conteudo">Voltar ao painel</Link>
      <button
        type="button"
        onClick={() => {
          exitPreview();
          window.location.href = window.location.pathname;
        }}
      >
        Sair da pré-visualização
      </button>
    </div>
  );
}

/** Mostra o link do menu com a marcação de página atual (aria-current). */
function NavItemLink({ item, className, onClick, children }: { item: NavItem; className?: string; onClick?: () => void; children?: ReactNode }) {
  const { pathname, hash } = useLocation();
  const active = isNavActive(item.to, pathname, hash);
  return (
    <Link
      to={item.to}
      className={[className, item.accent && 'is-accent', active && 'is-active'].filter(Boolean).join(' ')}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {children ?? item.label}
    </Link>
  );
}

/** Nome do estúdio + função ("Lash designer"), ao lado ou abaixo da marca. */
function BrandText({ className }: { className: string }) {
  const { content } = useSiteContent();
  const role = content.about.role?.trim();
  return (
    <span className={className}>
      <span className="mt-brand-name">{content.studioName}</span>
      {role && <span className="mt-brand-role">{role}</span>}
    </span>
  );
}

/** Elementos que recebem foco dentro do menu do celular (para prender o Tab). */
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function MobileMenu({ onClose }: { onClose: () => void }) {
  const { content } = useSiteContent();
  const ref = useRef<HTMLDivElement>(null);
  const whatsapp = content.contact.whatsapp;

  // Ao abrir, o foco vai para o botão de fechar.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('.mt-menu-close')?.focus({ preventScroll: true });
  }, []);

  // Esc fecha; Tab fica circulando dentro do menu.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div ref={ref} id="mt-mobile-menu" className="mt-mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" onKeyDown={onKeyDown}>
      <Swirls className="mt-mobile-menu-swirls" />
      <div className="mt-mobile-menu-head">
        <Link to="/" className="mt-brand" aria-label={`${content.studioName} — início`} onClick={onClose}>
          <BrandMark name={content.studioName} logoUrl={content.logo} size={40} />
          <BrandText className="mt-brand-text" />
        </Link>
        <button type="button" className="mt-icon-btn mt-menu-close" aria-label="Fechar menu" onClick={onClose}>
          <X aria-hidden />
        </button>
      </div>
      <nav className="mt-mobile-nav" aria-label="Menu principal">
        {[...NAV, ...MORE_NAV].map((item) => (
          <NavItemLink key={item.to} item={item} onClick={onClose}>
            <span>{item.label}</span>
            <ChevronRight aria-hidden />
          </NavItemLink>
        ))}
      </nav>
      <div className="mt-mobile-menu-foot">
        <Pill variant="rose" calendar to="/agendar" onClick={onClose}>
          Agendar meu horário
        </Pill>
        {whatsapp && (
          <a className="mt-pill mt-pill-outline-light mt-wa-pill" href={whatsappLink(whatsapp, WHATSAPP_GREETING)} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon size={20} />
            <span>Falar no WhatsApp</span>
          </a>
        )}
      </div>
    </div>
  );
}

function Header() {
  const { content } = useSiteContent();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Na página inicial, o cabeçalho fica transparente sobre a capa até rolar.
  const onCover = location.pathname === '/' && !scrolled && !open;

  // Qualquer navegação (inclusive para uma âncora da mesma página) fecha o menu.
  useEffect(() => setOpen(false), [location.pathname, location.hash, location.key]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    // Ao fechar, o foco volta para o botão do menu.
    if (!open && wasOpen.current) toggleRef.current?.focus({ preventScroll: true });
    wasOpen.current = open;
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header
      data-section="header"
      className={['mt-header', onCover ? 'is-cover' : 'is-solid', scrolled && 'is-scrolled', open && 'menu-open'].filter(Boolean).join(' ')}
    >
      <div className="container mt-header-inner">
        <Link to="/" className="mt-brand" aria-label={`${content.studioName} — início`}>
          <BrandMark name={content.studioName} logoUrl={content.logo} size={54} />
          <BrandText className="mt-brand-text" />
        </Link>
        <nav className="mt-nav" aria-label="Principal">
          {NAV.map((item) => (
            <NavItemLink key={item.to} item={item} className="mt-nav-link" />
          ))}
        </nav>
        <div className="mt-header-actions">
          <Pill variant="outline-light" small calendar arrow={false} to="/agendar" className="mt-header-cta">
            Agendar agora
          </Pill>
          <button
            ref={toggleRef}
            type="button"
            className="mt-icon-btn mt-menu-toggle"
            aria-label="Abrir menu"
            aria-expanded={open}
            aria-controls="mt-mobile-menu"
            onClick={() => setOpen(true)}
          >
            <Menu aria-hidden />
          </button>
        </div>
      </div>

      {open && <MobileMenu onClose={() => setOpen(false)} />}
    </header>
  );
}

/** A barra fixa do celular não aparece no agendamento (lá o botão já é a página). */
function showsMobileCta(pathname: string): boolean {
  return !pathname.startsWith('/agendar') && !pathname.startsWith('/agendamento');
}

function Footer() {
  const { content } = useSiteContent();
  const { pathname } = useLocation();
  const c = content.contact;
  const isHome = (pathname.replace(/\/+$/, '') || '/') === '/';
  const hasSocial = !!(c.instagram || c.whatsapp);
  return (
    <footer
      data-section="footer"
      className={['mt-footer', isHome ? 'is-home' : 'is-inner', showsMobileCta(pathname) && 'has-cta'].filter(Boolean).join(' ')}
    >
      {/* A onda tem a cor do fundo de quem vem acima (creme na inicial, fundo claro nas outras páginas) */}
      <Wave position="top" color="var(--mt-footer-edge)" />
      <Swirls className="mt-footer-swirls is-left" />
      <Swirls className="mt-footer-swirls is-right" />
      <PalmLeaf className="mt-footer-palm" />

      <div className="container mt-footer-inner">
        <div className="mt-footer-top">
          <Link to="/" className="mt-footer-brand" aria-label={`${content.studioName} — início`}>
            <BrandMark name={content.studioName} logoUrl={content.logo} size={70} />
            <BrandText className="mt-footer-brand-text" />
          </Link>
          <p className="mt-footer-tagline">
            Realce o que há de mais <span className="mt-footer-tagline-accent">bonito</span> em você.
            <Heart className="mt-footer-heart" aria-hidden />
          </p>
          <Pill variant="outline-light" calendar arrow={false} to="/agendar" className="mt-footer-cta">
            Agendar agora
          </Pill>
        </div>

        <div className={['mt-footer-bottom', hasSocial ? '' : 'no-social'].join(' ')}>
          {hasSocial && (
            <ul className="mt-footer-social">
              {c.instagram && (
                <li>
                  <a href={instagramUrl(c.instagram)} target="_blank" rel="noopener noreferrer" aria-label="Instagram (abre em nova aba)">
                    <InstagramIcon size={23} strokeWidth={1.6} />
                  </a>
                </li>
              )}
              {c.whatsapp && (
                <li>
                  <a href={whatsappLink(c.whatsapp, WHATSAPP_GREETING)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp (abre em nova aba)">
                    <WhatsAppIcon size={24} />
                  </a>
                </li>
              )}
            </ul>
          )}
          <nav className="mt-footer-nav" aria-label="Rodapé">
            {[...NAV, ...MORE_NAV].map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-footer-meta">
            <span>
              © {new Date().getFullYear()} {content.studioName}. Todos os direitos reservados.
            </span>
            <Link to="/admin" className="mt-footer-admin">
              Área da profissional
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function MobileCta() {
  const { content } = useSiteContent();
  const { pathname } = useLocation();
  if (!showsMobileCta(pathname)) return null;
  const whatsapp = content.contact.whatsapp;
  return (
    <div className="mt-mobile-cta">
      <Pill variant="rose" calendar arrow={false} to="/agendar" className="mt-mobile-cta-main">
        Agendar meu horário
      </Pill>
      {whatsapp && (
        <a
          className="mt-mobile-cta-wa"
          href={whatsappLink(whatsapp, WHATSAPP_GREETING)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
        >
          <WhatsAppIcon size={22} />
        </a>
      )}
    </div>
  );
}

/**
 * Abertura enquanto o conteúdo publicado chega (só na primeira visita:
 * depois o site abre com o conteúdo guardado). Nunca mostra textos de exemplo.
 */
function SiteSplash() {
  const { content } = useSiteContent();
  return (
    <div className="site-splash" role="status" aria-label="Carregando o site">
      <span className="site-splash-mark">
        <Monogram name={content.studioName} size={38} />
      </span>
      <span className="site-splash-line" aria-hidden />
    </div>
  );
}

/** O banco não respondeu e não há conteúdo guardado: melhor avisar do que mostrar dados falsos. */
function SiteUnavailable() {
  const { content, retry, retrying } = useSiteContent();
  return (
    <div className="site-splash" role="alert">
      <span className="site-splash-mark">
        <Monogram name={content.studioName} size={38} />
      </span>
      <h1 className="site-splash-title">Não conseguimos carregar o site agora</h1>
      <p className="site-splash-text">Verifique sua conexão e tente de novo em instantes.</p>
      <Button variant="secondary" icon={<RotateCw />} loading={retrying} onClick={retry}>
        Tentar novamente
      </Button>
    </div>
  );
}

/**
 * Rola até a âncora (#sobre, #contato) descontando o cabeçalho fixo (via
 * scroll-padding-top no html). As seções só existem depois que os dados
 * chegam, então tenta de novo por alguns segundos. Para se a pessoa rolar.
 */
function scrollToAnchor(hash: string, smooth: boolean): () => void {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    /* âncora malformada: usa como veio */
  }
  let tries = 0;
  let timer = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
    window.clearTimeout(timer);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('keydown', stop);
  };
  const attempt = () => {
    if (stopped) return;
    const el = document.getElementById(id);
    if (!el) {
      if (tries++ < 40) timer = window.setTimeout(attempt, 100);
      return;
    }
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
    // Vindo de outra página, fotos que terminam de carregar podem empurrar a seção: confere mais uma vez.
    if (!smooth) {
      timer = window.setTimeout(() => {
        if (!stopped) el.scrollIntoView({ behavior: 'instant', block: 'start' });
      }, 700);
    }
  };
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('keydown', stop);
  attempt();
  return stop;
}

/**
 * Rolagem ao navegar: topo ao trocar de página; âncora quando houver (#sobre);
 * na mesma página, clicar de novo no link (ex.: "Início") rola suavemente.
 */
function useScrollOnNavigate() {
  const { pathname, hash, key } = useLocation();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    const samePage = prev.current === pathname;
    prev.current = pathname;
    if (hash.length > 1) return scrollToAnchor(hash, samePage);
    window.scrollTo({ top: 0, behavior: samePage ? 'smooth' : 'instant' });
  }, [pathname, hash, key]);
}

export function PublicLayout() {
  const { pathname } = useLocation();
  const { loading, failed } = useSiteContent();
  useScrollOnNavigate();
  usePageTitle(pageTitle(pathname));

  if (loading) return <SiteSplash />;
  if (failed) return <SiteUnavailable />;

  return (
    <div className="mt-site" style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <StructuredData />
      <PreviewBar />
      <DemoBar />
      <Header />
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
      <Footer />
      <MobileCta />
    </div>
  );
}
