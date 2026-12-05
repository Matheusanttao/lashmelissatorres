import { useState, type CSSProperties } from 'react';
import type { AppointmentStatus } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/format';

/**
 * Marca: olho fechado com o traço do delineado subindo no canto e cílios
 * curvos abrindo em leque, mais longos no canto externo.
 */
export function LashMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g transform="translate(-1.5 -0.5)">
        <path d="M7 17Q23 37 39 17q2.6-1.2 4.4-4.6" strokeWidth="1.9" />
        <path
          d="M10.2 20.6Q7.31 23.49 4.42 24.14M14.57 24.23Q11.72 28.56 9.06 30.62M18.95 26.36Q17.13 32.09 15.82 35.54M23.32 27Q23.48 33.54 24.51 37.53M27.69 26.14Q30.03 32.52 33.5 35.69M32.07 23.79Q35.96 29.28 41.06 30.73M36.44 19.94Q40.95 24.24 46.59 23.84"
          strokeWidth="1.4"
        />
      </g>
    </svg>
  );
}

/**
 * Logo: marca numa moldura redonda fina, nome em versalete espaçado e,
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
          <LashMark size={34} />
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
