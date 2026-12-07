/**
 * Kit visual do site (vinho + rosé): peças usadas por todas as seções da
 * página inicial e pelo cabeçalho/rodapé. Classes com prefixo "mt-".
 */
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays } from 'lucide-react';

/** Palavras do ramo que não entram no monograma ("Melissa Torres Lash" → "MT"). */
const NOT_INITIALS = new Set(['lash', 'lashes', 'studio', 'stúdio', 'estudio', 'estúdio', 'espaço', 'espaco', 'designer', 'design', 'beauty', 'cílios', 'cilios', 'by', 'de', 'da', 'do', 'das', 'dos', 'e']);

/** Iniciais do nome: "Melissa Torres" → "MT". */
export function initialsOf(name: string): string {
  const all = name.trim().split(/\s+/).filter(Boolean);
  const kept = all.filter((w) => !NOT_INITIALS.has(w.toLocaleLowerCase('pt-BR')));
  const words = kept.length ? kept : all;
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toLocaleUpperCase('pt-BR');
}

/** Rótulo pequeno em versalete, com o fio antes ("— NOSSOS SERVIÇOS"). */
export function Eyebrow({ children, line = true, className }: { children: ReactNode; line?: boolean; className?: string }) {
  return <span className={['mt-eyebrow', line && 'has-line', className].filter(Boolean).join(' ')}>{children}</span>;
}

/** Palavra em letra cursiva rosé, como "olhar" em "realçar o seu olhar". */
export function Script({ children }: { children: ReactNode }) {
  return <em className="mt-script">{children}</em>;
}

/**
 * Título com a última palavra em cursiva. Para textos que vêm do painel
 * ("Um cuidado especial para realçar o seu olhar").
 */
export function ScriptLast({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <>{text}</>;
  const last = words.pop();
  return (
    <>
      {words.join(' ')} <Script>{last}</Script>
    </>
  );
}

export type PillVariant = 'rose' | 'wine' | 'outline-light' | 'outline-dark';

/**
 * Botão em pílula com seta, como no print. `to` = link interno; `href` = externo.
 * `calendar` coloca o ícone de calendário antes do texto.
 */
export function Pill({
  to,
  href,
  variant = 'rose',
  calendar,
  icon,
  arrow = true,
  small,
  className,
  children,
  onClick,
}: {
  to?: string;
  href?: string;
  variant?: PillVariant;
  calendar?: boolean;
  /** Ícone qualquer antes do texto (ex.: <WhatsAppIcon />). */
  icon?: ReactNode;
  arrow?: boolean;
  small?: boolean;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const cls = ['mt-pill', `mt-pill-${variant}`, small && 'is-small', className].filter(Boolean).join(' ');
  const inner = (
    <>
      {calendar && <CalendarDays className="mt-pill-icon" aria-hidden />}
      {icon && <span className="mt-pill-icon" aria-hidden>{icon}</span>}
      <span>{children}</span>
      {arrow && <ArrowRight className="mt-pill-arrow" aria-hidden />}
    </>
  );
  if (href) {
    const external = /^https?:/.test(href);
    return (
      <a className={cls} href={href} onClick={onClick} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {inner}
      </a>
    );
  }
  return (
    <Link className={cls} to={to ?? '/agendar'} onClick={onClick}>
      {inner}
    </Link>
  );
}

/** Ícone do WhatsApp em traço (o lucide não tem). Herda a cor e o tamanho. */
export function WhatsAppIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4l-4.5 1.1Z" />
      <path d="M9 8.6c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .5-.1.7l-.5.6c.6 1.2 1.6 2.2 2.8 2.8l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.1.6-.6.8-.6.3-1.6.5-3-.2a9.3 9.3 0 0 1-4.3-4.3c-.7-1.4-.5-2.4-.2-3Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Monograma da marca: as iniciais em serifa fina, sobrepostas, com
 * degradê rosé-dourado. `glow` acende como letreiro neon.
 */
export function Monogram({
  name,
  size = 44,
  glow,
  outline,
  className,
}: {
  name: string;
  size?: number;
  glow?: boolean;
  /** Letras só em contorno fino, como tubo de neon (use com glow). */
  outline?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const letters = initialsOf(name) || 'MT';
  const [a, b] = [letters[0], letters[1] ?? ''];
  return (
    <svg
      className={['mt-monogram', glow && 'is-glow', outline && 'is-outline', className].filter(Boolean).join(' ')}
      width={size * 1.25}
      height={size}
      viewBox="0 0 125 100"
      role="img"
      aria-label={letters}
    >
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6d3c6" />
          <stop offset="0.45" stopColor="#dc9a8a" />
          <stop offset="1" stopColor="#a9574c" />
        </linearGradient>
      </defs>
      <g
        fill={outline ? 'none' : `url(#g${id})`}
        stroke={outline ? `url(#g${id})` : undefined}
        strokeWidth={outline ? 1.8 : undefined}
        fontFamily="'Cormorant Garamond', Georgia, serif"
        fontWeight="500"
      >
        <text x={b ? 6 : 30} y="82" fontSize="92">{a}</text>
        {b && <text x="58" y="82" fontSize="92">{b}</text>}
      </g>
      {/* Folhinha delicada no alto, sobre o encontro das letras (como no logotipo) */}
      <path
        d={b ? 'M63 19c4-7 11-9 16-8-2 6-8 10-16 8Zm0 0c-3-5-2-10 1-13 3 4 2 9-1 13Z' : 'M70 19c4-7 11-9 16-8-2 6-8 10-16 8Zm0 0c-3-5-2-10 1-13 3 4 2 9-1 13Z'}
        fill="none"
        stroke={`url(#g${id})`}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Logo enviado no painel ou, sem ele, o monograma. */
export function BrandMark({
  name,
  logoUrl,
  size = 44,
  glow,
  outline,
}: {
  name: string;
  logoUrl?: string | null;
  size?: number;
  glow?: boolean;
  outline?: boolean;
}) {
  if (logoUrl) return <img src={logoUrl} alt="" className="mt-brand-img" style={{ height: size }} />;
  return <Monogram name={name} size={size} glow={glow} outline={outline} />;
}

/**
 * Borda ondulada entre seções. Fica colada no topo ou na base da seção
 * (que precisa de position: relative) e é pintada com `color`.
 */
export function Wave({ position, color, className, flip }: { position: 'top' | 'bottom'; color: string; className?: string; flip?: boolean }) {
  const d =
    position === 'bottom'
      ? 'M0 64 C 240 20, 520 8, 760 30 S 1220 70, 1440 22 L1440 80 L0 80 Z'
      : 'M0 16 C 240 60, 520 72, 760 50 S 1220 10, 1440 58 L1440 0 L0 0 Z';
  return (
    <svg
      className={['mt-wave', `is-${position}`, className].filter(Boolean).join(' ')}
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
      aria-hidden
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d={d} fill={color} />
    </svg>
  );
}

/** Fios rosados finos e curvos, decoração dos cantos (capa e rodapé). */
export function Swirls({ className }: { className?: string }) {
  return (
    <svg className={['mt-swirls', className].filter(Boolean).join(' ')} viewBox="0 0 400 300" fill="none" aria-hidden>
      <path d="M-10 250C80 220 140 140 230 120S370 120 420 40" stroke="currentColor" strokeWidth="1" />
      <path d="M-10 270C90 245 160 165 245 148S380 150 420 70" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
      <path d="M20 300C110 260 190 200 270 188S390 196 420 120" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
    </svg>
  );
}

/**
 * Folha de palmeira desfocada, decoração das bordas (como a planta do print).
 * Desenhada por código: um caule curvo com folíolos alongados.
 */
export function PalmLeaf({ className }: { className?: string }) {
  // Folíolos largos ao longo de um caule curvo; uma segunda folha atrás deixa a planta mais cheia.
  const leaflets = Array.from({ length: 15 }, (_, i) => {
    const t = (i + 1) / 16;
    const x = 20 + t * 200;
    const y = 300 - t * 230 - Math.sin(t * Math.PI) * 30;
    const len = 96 * Math.sin(t * Math.PI * 0.95 + 0.15);
    const side = i % 2 === 0 ? 1 : -1;
    const ang = (-35 + side * 58) * (Math.PI / 180);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const ex = x + dx * len;
    const ey = y + dy * len;
    // Largura do folíolo: deslocamento perpendicular ao seu eixo
    const w = len * 0.2;
    const mx = (x + ex) / 2;
    const my = (y + ey) / 2;
    const c1 = [mx - dy * w, my + dx * w];
    const c2 = [mx + dy * w * 0.55, my - dx * w * 0.55];
    const f = (n: number) => n.toFixed(1);
    return `M${f(x)} ${f(y)} Q${f(c1[0])} ${f(c1[1])} ${f(ex)} ${f(ey)} Q${f(c2[0])} ${f(c2[1])} ${f(x)} ${f(y)}Z`;
  });
  const frond = (
    <>
      <path d="M20 300 Q 110 190 222 62" stroke="currentColor" strokeWidth="3" fill="none" />
      {leaflets.map((d, i) => (
        <path key={i} d={d} fill="currentColor" />
      ))}
    </>
  );
  return (
    <svg className={['mt-palm', className].filter(Boolean).join(' ')} viewBox="0 0 260 320" aria-hidden>
      <g opacity="0.75" transform="translate(-30 40) rotate(-22 20 300) scale(0.85)">{frond}</g>
      {frond}
    </svg>
  );
}
