import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell, CalendarDays, CalendarPlus, ChevronRight, ExternalLink, FileText, Home, Images, LayoutGrid, Lock, LogOut, Menu, Palette,
  Plus, Settings, Sparkles, UserPlus, Users, BellPlus, Wallet, MessageSquareText, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useSiteContent } from '@/hooks/useSiteContent';
import { LashMark, Logo } from '@/components/ui/Brand';
import { IconButton } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { usePendingAppointments, useReminders } from './api';
import { useAdminActions } from './AdminActions';
import { todayKey } from '@/lib/format';

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };

const MAIN: NavItem[] = [
  { to: '/admin', label: 'Visão geral', icon: LayoutGrid, end: true },
  { to: '/admin/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/admin/ata', label: 'Ata do dia', icon: FileText },
  { to: '/admin/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
  { to: '/admin/lembretes', label: 'Lembretes e tarefas', icon: Bell },
];
const SITE: NavItem[] = [
  { to: '/admin/servicos', label: 'Serviços e preços', icon: Sparkles },
  { to: '/admin/galeria', label: 'Galeria', icon: Images },
  { to: '/admin/conteudo', label: 'Conteúdo do site', icon: Palette },
  { to: '/admin/configuracoes', label: 'Horários e agenda', icon: Settings },
];
const GROUP_MAIN = 'Gestão do estúdio';
const GROUP_SITE = 'Site e configurações';

/** Seção atual do painel (ícone, nome e grupo), usada no banner do topo. */
function useRouteMeta() {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/admin';
  const all = [...MAIN.map((n) => ({ ...n, group: GROUP_MAIN })), ...SITE.map((n) => ({ ...n, group: GROUP_SITE }))];
  const match = all
    .filter((n) => (n.end ? path === n.to : path === n.to || path.startsWith(`${n.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return match ?? all[0];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'AD';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function useBadges() {
  const pending = usePendingAppointments();
  const reminders = useReminders();
  const today = todayKey();
  const dueReminders = (reminders.data ?? []).filter((r) => !r.done && r.due_date <= today).length;
  return { pending: pending.data?.length ?? 0, reminders: dueReminders };
}

/** Lugar do banner onde cada página coloca o seu cabeçalho. */
const HeroSlot = createContext<HTMLElement | null>(null);

/** Ornamento do banner: leque de cílios, brilhos e luzes suaves. */
function HeroArt({ image }: { image?: string | null }) {
  return (
    <div className="admin-hero-art" aria-hidden>
      {image && <img src={image} alt="" className="admin-hero-photo" />}
      <span className="hero-glow hero-glow-a" />
      <span className="hero-glow hero-glow-b" />
      <svg className="hero-lashes" viewBox="0 0 520 260" fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M40 92c118 120 322 120 440 0" strokeWidth="2.4" />
        {Array.from({ length: 19 }).map((_, i) => {
          const t = i / 18;
          const x = 52 + t * 416;
          const y = 92 + Math.sin(t * Math.PI) * 88;
          const dx = (t - 0.5) * 70;
          const len = 34 + Math.sin(t * Math.PI) * 30;
          return <path key={i} d={`M${x} ${y} q${dx * 0.35} ${len * 0.6} ${dx} ${len}`} strokeWidth="1.6" />;
        })}
        <path d="M90 60c96 70 244 70 340 0" strokeWidth="1" strokeDasharray="2 7" />
      </svg>
      <svg className="hero-spark hero-spark-1" viewBox="0 0 24 24"><path d="M12 0c.9 5.6 2.9 8.6 12 12-9.1 3.4-11.1 6.4-12 12-.9-5.6-2.9-8.6-12-12 9.1-3.4 11.1-6.4 12-12Z" fill="currentColor" /></svg>
      <svg className="hero-spark hero-spark-2" viewBox="0 0 24 24"><path d="M12 0c.9 5.6 2.9 8.6 12 12-9.1 3.4-11.1 6.4-12 12-.9-5.6-2.9-8.6-12-12 9.1-3.4 11.1-6.4 12-12Z" fill="currentColor" /></svg>
      <svg className="hero-spark hero-spark-3" viewBox="0 0 24 24"><path d="M12 0c.9 5.6 2.9 8.6 12 12-9.1 3.4-11.1 6.4-12 12-.9-5.6-2.9-8.6-12-12 9.1-3.4 11.1-6.4 12-12Z" fill="currentColor" /></svg>
    </div>
  );
}

export function AdminLayout() {
  const { session, signOut } = useAuth();
  const { content } = useSiteContent();
  const actions = useAdminActions();
  const badges = useBadges();
  const location = useLocation();
  const meta = useRouteMeta();
  const [sheet, setSheet] = useState<'new' | 'more' | null>(null);
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null);

  useEffect(() => setSheet(null), [location.pathname]);
  useEffect(() => {
    document.title = `Painel · ${content.studioName}`;
  }, [content.studioName, location.pathname]);

  const quick = (fn: () => void) => () => {
    setSheet(null);
    fn();
  };

  const ownerName = content.about.name?.trim() || 'Administradora';
  const ownerRole = content.about.role?.trim() || 'Lash designer';
  const MetaIcon = meta.icon;

  const navLink = (n: NavItem) => (
    <NavLink key={n.to} to={n.to} end={n.end} className="side-link">
      <n.icon aria-hidden />
      <span className="side-link-label">{n.label}</span>
      {n.to === '/admin/agenda' && badges.pending > 0 && <span className="count" title="Solicitações pendentes">{badges.pending}</span>}
      {n.to === '/admin/lembretes' && badges.reminders > 0 && <span className="count" title="Lembretes para hoje ou vencidos">{badges.reminders}</span>}
      <ChevronRight className="chev" aria-hidden />
    </NavLink>
  );

  return (
    <HeroSlot.Provider value={heroSlot}>
      <div className="admin">
        <aside className="sidebar" aria-label="Menu do painel">
          <Link to="/admin" className="sidebar-brand">
            {content.logo ? (
              <img src={content.logo} alt="" className="sidebar-logo-img" />
            ) : (
              <span className="sidebar-mark"><LashMark size={30} /></span>
            )}
            <span style={{ minWidth: 0 }}>
              <span className="sidebar-brand-name">{content.studioName}</span>
              <small>Painel administrativo</small>
            </span>
          </Link>

          <div className="side-user">
            <span className="side-avatar">
              {content.about.photo ? <img src={content.about.photo} alt="" /> : initials(ownerName)}
            </span>
            <span className="side-user-text">
              <strong>{ownerName}</strong>
              <span>{ownerRole}</span>
            </span>
          </div>
          <div className="side-role" title={session?.user.email}>
            Acesso: <b>Administradora</b>
          </div>

          <div className="side-tools" role="toolbar" aria-label="Atalhos">
            <button type="button" className="side-tool" data-tip="Novo agendamento" aria-label="Novo agendamento" onClick={() => actions.newAppointment()}>
              <CalendarPlus aria-hidden />
            </button>
            <button type="button" className="side-tool" data-tip="Nova cliente" aria-label="Nova cliente" onClick={() => actions.newClient()}>
              <UserPlus aria-hidden />
            </button>
            <button type="button" className="side-tool" data-tip="Divulgar horários" aria-label="Divulgar horários livres" onClick={() => actions.shareSlots()}>
              <MessageSquareText aria-hidden />
            </button>
            <Link to="/admin/lembretes" className="side-tool" data-tip="Lembretes do dia" aria-label="Lembretes do dia">
              <Bell aria-hidden />
              {badges.reminders > 0 && <span className="tool-badge">{badges.reminders}</span>}
            </Link>
            <a href="/" target="_blank" rel="noopener noreferrer" className="side-tool" data-tip="Ver o site" aria-label="Ver o site">
              <ExternalLink aria-hidden />
            </a>
          </div>

          <nav className="sidebar-nav">
            <div className="sidebar-group">{GROUP_MAIN}</div>
            {MAIN.map(navLink)}
            <div className="sidebar-group">{GROUP_SITE}</div>
            {SITE.map(navLink)}
          </nav>

          <div className="sidebar-foot">
            <button type="button" className="side-logout" onClick={signOut}>
              <LogOut aria-hidden /> Sair
            </button>
          </div>
        </aside>

        <div className="admin-main">
          <header className="admin-topbar">
            <Link to="/admin">
              <Logo name={content.studioName} logoUrl={content.logo} />
            </Link>
            <IconButton label="Mais opções" onClick={() => setSheet('more')}>
              <Menu />
            </IconButton>
          </header>

          <section className="admin-hero">
            <HeroArt image={content.heroImage} />
            <div className="admin-hero-inner">
              <div className="hero-slot" ref={setHeroSlot} />
              {/* Aparece só quando a página não tem cabeçalho próprio */}
              <div className="page-header hero-default">
                <span className="page-header-icon"><MetaIcon aria-hidden /></span>
                <div className="page-header-text">
                  <span className="page-eyebrow">{meta.group}</span>
                  <h1>{meta.label}</h1>
                </div>
              </div>
            </div>
          </section>

          <main className="admin-content">
            <Outlet />
          </main>
        </div>

        {/* Navegação inferior no celular, ao alcance do polegar */}
        <nav className="bottom-nav" aria-label="Navegação do painel">
          <NavLink to="/admin" end>
            <Home aria-hidden /> Início
          </NavLink>
          <NavLink to="/admin/agenda">
            <CalendarDays aria-hidden /> Agenda
            {badges.pending > 0 && <span className="dot">{badges.pending}</span>}
          </NavLink>
          <button type="button" className="fab" aria-label="Criar novo" onClick={() => setSheet('new')}>
            <Plus aria-hidden />
          </button>
          <NavLink to="/admin/clientes">
            <Users aria-hidden /> Clientes
          </NavLink>
          <NavLink to="/admin/lembretes">
            <Bell aria-hidden /> Tarefas
            {badges.reminders > 0 && <span className="dot">{badges.reminders}</span>}
          </NavLink>
        </nav>

        <Modal open={sheet === 'new'} onClose={() => setSheet(null)} title="Criar" size="sm">
          <div className="action-grid">
            <button type="button" className="action-tile" onClick={quick(() => actions.newAppointment())}>
              <span className="icon-circle"><CalendarPlus aria-hidden /></span>
              <span>Novo agendamento<small>Marcar horário</small></span>
            </button>
            <button type="button" className="action-tile" onClick={quick(() => actions.newClient())}>
              <span className="icon-circle"><UserPlus aria-hidden /></span>
              <span>Nova cliente<small>Cadastro rápido</small></span>
            </button>
            <button type="button" className="action-tile" onClick={quick(() => actions.newBlock())}>
              <span className="icon-circle"><Lock aria-hidden /></span>
              <span>Bloquear horário<small>Ou registrar folga</small></span>
            </button>
            <button type="button" className="action-tile" onClick={quick(() => actions.newReminder())}>
              <span className="icon-circle"><BellPlus aria-hidden /></span>
              <span>Lembrete<small>Tarefa do dia</small></span>
            </button>
            <button type="button" className="action-tile wide" onClick={quick(() => actions.shareSlots())}>
              <span className="icon-circle"><MessageSquareText aria-hidden /></span>
              <span>Divulgar horários livres<small>Gera a mensagem pronta para o WhatsApp</small></span>
            </button>
          </div>
        </Modal>

        <Modal open={sheet === 'more'} onClose={() => setSheet(null)} title="Menu" size="sm">
          <div className="more-list">
            {[...MAIN, ...SITE].map((n) => (
              <Link key={n.to} to={n.to}>
                <n.icon aria-hidden /> {n.label}
              </Link>
            ))}
            <a href="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden /> Ver o site
            </a>
            <button type="button" onClick={signOut}>
              <LogOut aria-hidden /> Sair
            </button>
          </div>
        </Modal>
      </div>
    </HeroSlot.Provider>
  );
}

/**
 * Cabeçalho da página. É desenhado dentro do banner do topo do painel;
 * o ícone e o grupo vêm da seção atual, a menos que sejam informados.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
  icon,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  icon?: LucideIcon;
}) {
  const slot = useContext(HeroSlot);
  const meta = useRouteMeta();
  const Icon = icon ?? meta.icon;
  if (!slot) return null;
  return createPortal(
    <div className="page-header">
      <span className="page-header-icon"><Icon aria-hidden /></span>
      <div className="page-header-text">
        <span className="page-eyebrow">{eyebrow ?? meta.group}</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>,
    slot,
  );
}
