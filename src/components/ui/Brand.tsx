import { useId, useState, type CSSProperties } from 'react';
import type { AppointmentStatus } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/format';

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

/**
 * Monograma da marca: as iniciais em serifa fina, sobrepostas, com uma
 * folhinha no encontro das letras. Em degradê rosé-dourado (`tone="rose"`)
 * ou na cor do texto (`tone="current"`, para selos coloridos do painel).
 * `glow` acende como letreiro neon.
 */
export function Monogram({
  name,
  size = 44,
  glow,
  outline,
  tone = 'rose',
  className,
}: {
  name: string;
  size?: number;
  glow?: boolean;
  /** Letras só em contorno fino, como tubo de neon (use com glow). */
  outline?: boolean;
  tone?: 'rose' | 'current';
  className?: string;
}) {
  const id = useId().replace(/:/g, '');
  const letters = initialsOf(name) || 'MT';
  const [a, b] = [letters[0], letters[1] ?? ''];
  const paint = tone === 'current' ? 'currentColor' : `url(#g${id})`;
  return (
    <svg
      className={['mt-monogram', glow && 'is-glow', outline && 'is-outline', className].filter(Boolean).join(' ')}
      width={size * 1.25}
      height={size}
      viewBox="0 0 125 100"
      role="img"
      aria-label={letters}
    >
      {tone === 'rose' && (
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6d3c6" />
            <stop offset="0.45" stopColor="#dc9a8a" />
            <stop offset="1" stopColor="#a9574c" />
          </linearGradient>
        </defs>
      )}
      <g
        fill={outline ? 'none' : paint}
        stroke={outline ? paint : undefined}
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
        stroke={paint}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Logo: monograma num selo, nome em versalete espaçado e,
 * opcionalmente, um subtítulo pequeno ("Lash designer").
 */
export function Logo({
  name,
  logoUrl,
  compact,
  subtitle,
}: {
  name: string;
  logoUrl?: string | null;
  compact?: boolean;
  subtitle?: string;
}) {
  return (
    <span className={`logo ${compact ? 'compact' : ''}`}>
      {logoUrl ? (
        <img src={logoUrl} alt="" className="logo-img" />
      ) : (
        <span className="logo-mark">
          <Monogram name={name} size={26} tone="current" />
        </span>
      )}
      {!compact && (
        <span className="logo-text">
          <span className="logo-name">{name}</span>
          {subtitle?.trim() && <span className="logo-sub">{subtitle.trim()}</span>}
        </span>
      )}
    </span>
  );
}

/** Pequeno ornamento entre títulos. */
export function Ornament({ className }: { className?: string }) {
  return (
    <svg className={className} width="88" height="14" viewBox="0 0 88 14" fill="none" aria-hidden>
      <path d="M0 7h32M56 7h32" stroke="currentColor" strokeWidth="1" />
      <path d="M44 1.5c1.2 2.4 3 3.9 5.5 5.5-2.5 1.6-4.3 3.1-5.5 5.5-1.2-2.4-3-3.9-5.5-5.5 2.5-1.6 4.3-3.1 5.5-5.5Z" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

const DEMO_GRADIENTS = [
  ['#f6e4df', '#ecd2cc', '#e7c6c1'],
  ['#f4e9e1', '#ead7cb', '#dfc3b4'],
  ['#f8e8e8', '#efd4d7', '#e3bcc2'],
  ['#f5ebe4', '#efdcd6', '#e5c9c6'],
];

/**
 * Ilustração usada no lugar de fotos ainda não cadastradas.
 * Sempre acompanhada do selo "Imagem ilustrativa".
 */
export function DemoImage({ seed = 0, label = 'Imagem ilustrativa', className, style }: {
  seed?: number;
  label?: string | null;
  className?: string;
  style?: CSSProperties;
}) {
  const g = DEMO_GRADIENTS[Math.abs(seed) % DEMO_GRADIENTS.length];
  const angle = 140 + (seed % 5) * 12;
  return (
    <div
      className={['demo-img', className].filter(Boolean).join(' ')}
      style={{ background: `linear-gradient(${angle}deg, ${g[0]}, ${g[1]} 55%, ${g[2]})`, ...style }}
      role="img"
      aria-label={label ?? 'Imagem ilustrativa'}
    >
      <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <circle cx={seed % 2 ? 150 : 48} cy="46" r="58" fill="#fff" opacity=".28" />
        <circle cx={seed % 2 ? 40 : 160} cy="170" r="44" fill="#fff" opacity=".2" />
        <g stroke="#a86a74" strokeLinecap="round" fill="none" opacity=".55" transform="translate(0 6)">
          <path d="M52 96c26 26 70 26 96 0" strokeWidth="2" />
          {Array.from({ length: 11 }).map((_, i) => {
            const t = i / 10;
            const x = 56 + t * 88;
            const y = 96 + Math.sin(t * Math.PI) * 19.5;
            const dx = (t - 0.5) * 14;
            return <path key={i} d={`M${x} ${y} q${dx * 0.4} 8 ${dx} ${13 + Math.sin(t * Math.PI) * 5}`} strokeWidth="1.3" />;
          })}
        </g>
      </svg>
      {label && <span className="demo-img-label">{label}</span>}
    </div>
  );
}

/** Imagem com carregamento suave; mostra a ilustração se não houver foto. */
export function Photo({
  src,
  alt,
  seed,
  className,
  demoLabel,
  eager,
}: {
  src?: string | null;
  alt: string;
  seed?: number;
  className?: string;
  demoLabel?: string | null;
  eager?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <DemoImage seed={seed} className={className} label={demoLabel} />;
  return (
    <img
      src={src}
      alt={alt}
      className={['photo', loaded && 'is-loaded', className].filter(Boolean).join(' ')}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={`status status-${status} status-badge`}>{STATUS_LABEL[status]}</span>;
}

/** Ícone do Instagram (traço simples, no mesmo estilo dos demais ícones). */
export function InstagramIcon({ size = 24, ...rest }: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
