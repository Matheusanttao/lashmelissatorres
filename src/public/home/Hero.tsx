import { useCallback, useState } from 'react';
import { Gem, Heart, ShieldCheck } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import portrait from '@/assets/melissa-retrato.webp';
import { Eyebrow, Pill, ScriptLast, Swirls } from './kit';

/** Selos de confiança logo abaixo dos botões, como no print. */
const TRUST = [
  { icon: ShieldCheck, label: 'Atendimento seguro' },
  { icon: Gem, label: 'Qualidade garantida' },
  { icon: Heart, label: 'Beleza que dura' },
];

/**
 * Retrato da profissional (fundo recortado) dentro de um arco rosado, com um
 * segundo contorno fino deslocado para cima e para a direita. A base da foto
 * fica escondida sob a onda creme do fim da capa.
 */
function HeroPortrait() {
  const { content } = useSiteContent();
  const [loaded, setLoaded] = useState(false);
  const name = content.about.name.trim() || content.studioName.trim();
  const role = content.about.role.trim();

  // Foto já em cache pode terminar de carregar antes do onLoad: confere ao montar.
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <figure className={['mt-hero-art', loaded && 'is-loaded'].filter(Boolean).join(' ')}>
      <span className="mt-hero-ring" aria-hidden />
      <span className="mt-hero-arch" aria-hidden />
      <img
        ref={imgRef}
        className="mt-hero-portrait"
        src={portrait}
        alt={role ? `${name}, ${role.toLocaleLowerCase('pt-BR')}` : name}
        width={821}
        height={946}
        decoding="async"
        onLoad={() => setLoaded(true)}
      />
    </figure>
  );
}

/** Onda creme da base da capa: mais baixa à esquerda (sob os selos) e mais alta sob o retrato. */
function HeroWave() {
  return (
    <svg className="mt-wave is-bottom mt-hero-wave" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden>
      {/* Faixa rosada por trás, dando o brilho fino da borda */}
      <path
        className="mt-hero-wave-rim"
        d="M0 52 C 320 50, 720 35, 1010 16 C 1170 5, 1270 0, 1350 1 C 1395 2, 1422 8, 1440 14 L1440 80 L0 80 Z"
      />
      <path
        d="M0 58 C 320 57, 720 44, 1010 28 C 1170 19, 1270 12, 1350 16 C 1395 18, 1422 24, 1440 30 L1440 80 L0 80 Z"
        fill="var(--cream-300)"
      />
    </svg>
  );
}

/**
 * Capa da página inicial. Sem foto de capa cadastrada: texto à esquerda e
 * retrato no arco à direita. Com foto cadastrada (e carregada), ela cobre a
 * capa inteira com um véu vinho, e o retrato some.
 */
export function Hero() {
  const { content, loading } = useSiteContent();
  // Guardados pelo endereço da foto: trocar a foto já zera os dois, sem efeito
  // (um efeito poderia rodar depois do carregamento vindo do cache e esconder a foto).
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Sem foto cadastrada (ou se ela não carregar), mostra o retrato.
  const photo = content.heroImage && content.heroImage !== failedSrc ? content.heroImage : null;
  const tagline = content.tagline.trim();
  const heroText = content.heroText.trim();

  return (
    <section
      id="inicio"
      data-section="hero"
      className={['mt-section', 'mt-hero', photo ? 'has-photo' : 'has-portrait'].filter(Boolean).join(' ')}
    >
      <div className="mt-hero-bg" aria-hidden>
        {photo && (
          <img
            key={photo}
            src={photo}
            alt=""
            className={['mt-hero-photo', loadedSrc === photo && 'is-loaded'].filter(Boolean).join(' ')}
            decoding="async"
            onLoad={() => setLoadedSrc(photo)}
            onError={() => setFailedSrc(photo)}
          />
        )}
      </div>

      <Swirls className="mt-hero-swirls is-right" />
      <Swirls className="mt-hero-swirls is-left" />

      <div className="container mt-hero-inner">
        <div className="mt-hero-copy">
          {content.studioName.trim() && <Eyebrow className="mt-hero-eyebrow">{content.studioName}</Eyebrow>}
          <h1 className="mt-hero-title">
            <ScriptLast text={tagline || content.studioName} />
          </h1>
          <span className="mt-hero-rule" aria-hidden />
          {heroText && <p className="mt-hero-text">{heroText}</p>}
          <div className="mt-hero-actions">
            <Pill variant="rose" calendar to="/agendar">
              Agendar meu horário
            </Pill>
            <Pill variant="outline-light" to="/servicos">
              Ver procedimentos
            </Pill>
          </div>
          <ul className="mt-hero-trust">
            {TRUST.map(({ icon: Icon, label }) => (
              <li key={label}>
                <Icon aria-hidden />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>
        {/* Espera o conteúdo para não piscar o retrato antes da foto cadastrada. */}
        {!photo && !loading && <HeroPortrait />}
      </div>

      <HeroWave />
    </section>
  );
}
