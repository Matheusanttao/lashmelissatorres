import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarHeart, ChevronRight, Clock, Heart, Leaf, ShieldCheck } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { usePublicGallery, usePublicServices } from '@/hooks/usePublicData';
import { formatDuration, formatMoney, SERVICE_TYPE_LABEL } from '@/lib/format';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { Service } from '@/lib/types';
import { LashMark, Photo } from '@/components/ui/Brand';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import portrait from '@/assets/melissa-retrato.webp';
import { ContactSection, HowItWorks, Reveal, SectionHead, Sparkle, Testimonials } from '../parts';
import { DemoGallery, GalleryGrid } from '../GalleryView';

/** Destaca a última palavra da frase em itálico, como assinatura da marca. */
function Tagline({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return <>{text}</>;
  const last = words.pop();
  return (
    <>
      {words.join(' ')} <em>{last}</em>
    </>
  );
}

/** Retrato da profissional, com o fundo recortado, dentro de um arco rosado. */
function CoverPortrait() {
  const { content } = useSiteContent();
  const [loaded, setLoaded] = useState(false);
  const name = content.about.name.trim() || content.studioName.trim();
  const role = content.about.role.trim();
  return (
    <figure className={['cover-portrait', loaded && 'is-loaded'].filter(Boolean).join(' ')}>
      <span className="cover-arch-line" aria-hidden />
      <div className="cover-arch">
        <img
          src={portrait}
          alt={role ? `${name}, ${role.toLocaleLowerCase('pt-BR')}` : name}
          width={821}
          height={946}
          decoding="async"
          onLoad={() => setLoaded(true)}
        />
      </div>
      <Sparkle className="cover-spark cover-spark-1" />
      <Sparkle className="cover-spark cover-spark-2" />
      <figcaption className="cover-tag">
        <span className="cover-tag-mark">
          <LashMark size={26} />
        </span>
        <span className="cover-tag-text">
          <strong>{name}</strong>
          {role && <small>{role}</small>}
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Capa da página inicial. Sem foto de capa cadastrada, o texto fica à esquerda e o
 * retrato da profissional à direita; com foto cadastrada, ela cobre a tela inteira.
 */
function Cover() {
  const { content, loading } = useSiteContent();
  const ref = useRef<HTMLElement>(null);
  // Guardados pelo endereço da foto: trocar a foto já zera os dois, sem efeito
  // (um efeito poderia rodar depois do carregamento vindo do cache e esconder a foto).
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Sem foto cadastrada (ou se ela não carregar), mostra o retrato.
  const photo = content.heroImage && content.heroImage !== failedSrc ? content.heroImage : null;

  const goToContent = () => {
    const el = ref.current;
    if (!el) return;
    const header = document.querySelector<HTMLElement>('.site-header');
    window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight ?? 0) });
  };

  return (
    <section ref={ref} className={['cover', !photo && 'has-portrait'].filter(Boolean).join(' ')}>
      <div className="cover-bg" aria-hidden>
        {photo && (
          <img
            key={photo}
            src={photo}
            alt=""
            className={['cover-photo', loadedSrc === photo && 'is-loaded'].filter(Boolean).join(' ')}
            decoding="async"
            onLoad={() => setLoadedSrc(photo)}
            onError={() => setFailedSrc(photo)}
          />
        )}
      </div>

      <div className="container cover-inner">
        <div className="cover-copy">
          <span className="cover-eyebrow">{content.studioName}</span>
          <h1>
            <Tagline text={content.tagline} />
          </h1>
          {content.heroText && <p className="cover-text">{content.heroText}</p>}
          <div className="cover-actions">
            <ButtonLink to="/agendar" variant="light" size="lg" icon={<CalendarHeart />} iconRight={<ChevronRight />}>
              Agendar meu horário
            </ButtonLink>
            <ButtonLink to="/servicos" variant="glass" size="lg" className="cover-secondary">
              Ver procedimentos
            </ButtonLink>
          </div>
          <ul className="cover-trust">
            <li><ShieldCheck aria-hidden /> Materiais hipoalergênicos</li>
            <li><Leaf aria-hidden /> Biossegurança</li>
            <li><Heart aria-hidden /> Atendimento individual</li>
          </ul>
        </div>
        {/* Espera o conteúdo para não piscar o retrato antes da foto cadastrada. */}
        {!photo && !loading && <CoverPortrait />}
      </div>

      <button type="button" className="cover-scroll" onClick={goToContent} aria-label="Ir para o conteúdo">
        <span className="cover-scroll-line" aria-hidden />
        <span>Conheça</span>
        <ArrowDown aria-hidden />
      </button>
    </section>
  );
}

/** Faixa deslizante com os procedimentos, logo abaixo da capa. Decorativa. */
function Marquee() {
  const { services, loading } = usePublicServices();
  // Sem repetir nomes que só mudam nas maiúsculas ("Volume brasileiro" / "Volume Brasileiro").
  const seen = new Set<string>();
  const names = services
    .map((s) => s.name.trim())
    .filter((n) => {
      const key = n.toLocaleLowerCase('pt-BR');
      if (!n || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
  let words = [...names, 'Cuidado', 'Delicadeza', 'Acolhimento'];
  // Garante uma linha mais larga que a tela, para o laço não mostrar buracos.
  while (words.length < 10) words = [...words, ...words];
  return (
    <div className="marquee" aria-hidden>
      {!loading && (
        <div className="marquee-track">
          {[0, 1].map((k) => (
            <ul key={k}>
              {words.map((w, i) => (
                <li key={i}>
                  <span>{w}</span>
                  <Sparkle />
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Procedimento em destaque. Com foto: foto alta e informações sem caixa.
 * Sem foto: cartão tipográfico, para não encher a página de imagens provisórias.
 */
function ServiceTile({ service, index, demo, withPhoto }: { service: Service; index: number; demo?: boolean; withPhoto: boolean }) {
  const to = demo ? '/agendar' : `/agendar?servico=${service.id}`;
  const num = String(index + 1).padStart(2, '0');
  const body = (
    <div className="svc-body">
      <span className="svc-type">{SERVICE_TYPE_LABEL[service.type]}</span>
      <h3>{service.name}</h3>
      {service.description && <p>{service.description}</p>}
      <div className="svc-foot">
        <div className="svc-meta">
          <span className="svc-price">
            {service.price_is_from && <small>a partir de</small>}
            {formatMoney(service.price_cents)}
          </span>
          <span className="svc-time">
            <Clock aria-hidden /> {formatDuration(service.duration_minutes)}
          </span>
        </div>
        <Link to={to} className="svc-go" aria-label={`Agendar ${service.name}`}>
          <ArrowUpRight aria-hidden />
        </Link>
      </div>
    </div>
  );

  if (!withPhoto) {
    return (
      <Reveal className="svc svc-text" delay={index * 110}>
        <div className="svc-card">
          <div className="svc-card-top">
            <span className="svc-num" aria-hidden>{num}</span>
            {demo ? <span className="badge badge-demo">Exemplo</span> : <LashMark size={30} className="svc-card-mark" />}
          </div>
          {body}
        </div>
      </Reveal>
    );
  }

  return (
    <Reveal className="svc" delay={index * 110}>
      <Link to={to} className="svc-media" tabIndex={-1} aria-hidden>
        <Photo src={service.image_url} alt="" seed={index} />
        <span className="svc-num">{num}</span>
        {demo && <span className="badge badge-demo">Exemplo</span>}
      </Link>
      {body}
    </Reveal>
  );
}

function FeaturedServices() {
  const { services, isDemo, loading } = usePublicServices();
  const featured = services.filter((s) => s.featured);
  const list = (featured.length ? featured : services).slice(0, 3);
  // Fotos só quando todos os destaques têm: misturar foto e cartão desalinha a fileira.
  const withPhoto = list.length > 0 && list.every((s) => !!s.image_url);
  return (
    <section className="section home-services">
      <div className="container">
        <SectionHead
          split
          eyebrow="Procedimentos"
          title={<>Técnicas para cada <em className="script">olhar</em></>}
          text="Do efeito mais natural ao mais marcante, cada aplicação é desenhada para o formato dos seus olhos."
          action={
            <Link to="/servicos" className="link-arrow">
              Ver todos os serviços e preços <ArrowRight aria-hidden />
            </Link>
          }
        />
        <div className={`svc-grid count-${list.length || 3}`}>
          {loading
            ? [0, 1, 2].map((i) => <Skeleton key={i} h={480} r={28} />)
            : list.map((s, i) => <ServiceTile key={s.id} service={s} index={i} demo={isDemo} withPhoto={withPhoto} />)}
        </div>
      </div>
    </section>
  );
}

/** Selo circular com texto girando em volta da marca. */
function Seal({ role, studio }: { role: string; studio: string }) {
  const id = useId().replace(/:/g, '');
  // Espaços fixos: o SVG descartaria o espaço do fim, colando o texto no ponto.
  const sep = ' • ';
  const parts = [role, studio].map((p) => p.trim()).filter(Boolean);
  let text = parts.join(sep) + sep;
  if (text.length > 44) text = (parts[0] ?? '') + sep;
  while (text.length < 26) text += text;
  text = text.toLocaleUpperCase('pt-BR');
  return (
    <div className="seal" aria-hidden>
      <svg className="seal-ring" viewBox="0 0 120 120">
        <defs>
          <path id={id} d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
        </defs>
        <text>
          <textPath href={`#${id}`} textLength="280" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </svg>
      <span className="seal-mark">
        <LashMark size={34} />
      </span>
    </div>
  );
}

/** Iniciais do nome: "Melissa Torres" → "MT". */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toLocaleUpperCase('pt-BR');
}

function About() {
  const { content } = useSiteContent();
  const a = content.about;
  // Sem o nome da profissional, assina com o nome do estúdio.
  const name = a.name.trim() || content.studioName.trim();
  const firstName = name.split(/\s+/)[0];
  return (
    <section className="section home-about">
      <div className="container about-grid">
        <Reveal className="about-media">
          <span className="about-frame" aria-hidden />
          <div className="arch">
            {a.photo ? (
              <Photo src={a.photo} alt={name} seed={3} />
            ) : (
              // Sem foto: monograma no lugar de uma imagem provisória.
              <div className="arch-monogram" role="img" aria-label={name}>
                <LashMark size={46} className="arch-monogram-mark" />
                <span className="arch-monogram-letters">{initials(name)}</span>
                {a.role && <span className="arch-monogram-role">{a.role}</span>}
              </div>
            )}
          </div>
          <Seal role={a.role} studio={content.studioName} />
        </Reveal>
        <Reveal className="about-copy" delay={120}>
          <span className="eyebrow">A profissional</span>
          <h2>{a.title}</h2>
          <p className="about-text pre-line">{a.text}</p>
          <div className="about-foot">
            <div className="signature">
              {name}
              {a.role && <small>{a.role}</small>}
            </div>
            <ButtonLink to="/agendar" variant="secondary" iconRight={<ArrowRight />}>
              {firstName ? `Agendar com ${firstName}` : 'Agendar horário'}
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const SPACE_VALUES = [
  { icon: ShieldCheck, title: 'Higiene em cada detalhe', text: 'Materiais esterilizados e descartáveis a cada atendimento.' },
  { icon: Clock, title: 'Tempo só seu', text: 'Um atendimento por vez, sem pressa e sem espera.' },
  { icon: Heart, title: 'Conforto de verdade', text: 'Maca macia, mantinha e ambiente climatizado.' },
];

function Space() {
  const { content } = useSiteContent();
  const s = content.space;
  const photos = s.photos.filter(Boolean).slice(0, 2);
  const values = (
    <ol className="values">
      {SPACE_VALUES.map((v, i) => (
        <li key={v.title} className="value">
          <span className="value-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
          <div>
            <strong>{v.title}</strong>
            <span>{v.text}</span>
          </div>
          <v.icon className="value-icon" aria-hidden />
        </li>
      ))}
    </ol>
  );
  return (
    <section className="section section-nude home-space">
      <div className={`container space-grid ${photos.length ? '' : 'no-photos'}`}>
        <Reveal className="space-copy">
          <span className="eyebrow">O espaço</span>
          <h2>{s.title}</h2>
          <p className="pre-line">{s.text}</p>
          {photos.length > 0 && values}
        </Reveal>
        {photos.length > 0 ? (
          <Reveal className={`space-photos count-${photos.length}`} delay={120}>
            {photos.map((p, i) => (
              <div key={i} className={i === 0 ? 'space-photo main' : 'space-photo side'}>
                <Photo src={p} alt={`Espaço do ${content.studioName}`} seed={i + 5} />
              </div>
            ))}
          </Reveal>
        ) : (
          // Sem fotos do espaço: os diferenciais ocupam a coluna da direita.
          <Reveal className="space-values" delay={120}>
            {values}
          </Reveal>
        )}
      </div>
    </section>
  );
}

function GalleryPreview() {
  const { data, isLoading } = usePublicGallery();
  const items = data?.items ?? [];
  const featured = items.filter((i) => i.featured);
  // Cinco fotos montam o mosaico: uma grande e quatro menores.
  const list = (featured.length >= 5 ? featured : items).slice(0, 5);
  // Site no ar sem fotos publicadas: a seção sai, em vez de mostrar quadros de exemplo.
  if (isSupabaseConfigured && !isLoading && !list.length) return null;
  return (
    <section className="section home-gallery">
      <div className="container">
        <SectionHead
          split
          eyebrow="Trabalhos realizados"
          title={<>Olhares que <em className="script">encantam</em></>}
          text="Alguns resultados de clientes que autorizaram o uso das imagens."
          action={
            <Link to="/galeria" className="link-arrow">
              Ver galeria completa <ArrowRight aria-hidden />
            </Link>
          }
        />
        {isLoading ? (
          <div className="gallery-grid preview">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} h="100%" r={20} />
            ))}
          </div>
        ) : list.length ? (
          <GalleryGrid items={list} categories={data?.categories ?? []} preview />
        ) : (
          <DemoGallery count={5} preview />
        )}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="home">
      <Cover />
      <Marquee />
      <FeaturedServices />
      <About />
      <HowItWorks />
      <GalleryPreview />
      <Testimonials />
      <Space />
      <ContactSection />
    </div>
  );
}
