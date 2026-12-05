import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarHeart, ChevronRight, Clock, Heart, Leaf, ShieldCheck } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { usePublicGallery, usePublicServices } from '@/hooks/usePublicData';
import { formatDuration, formatMoney, SERVICE_TYPE_LABEL } from '@/lib/format';
import type { Service } from '@/lib/types';
import { LashMark, Photo } from '@/components/ui/Brand';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import defaultCover from '@/assets/capa-padrao.webp';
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

/** Capa da página inicial: foto em tela cheia com o texto sobre o lado esquerdo. */
function Cover() {
  const { content, loading } = useSiteContent();
  const ref = useRef<HTMLElement>(null);
  // Guardados pelo endereço da foto: trocar a foto já zera os dois, sem efeito
  // (um efeito poderia rodar depois do carregamento vindo do cache e esconder a foto).
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Sem foto cadastrada (ou se ela não carregar), usa a foto padrão do estúdio.
  const custom = content.heroImage && content.heroImage !== failedSrc ? content.heroImage : null;
  const photo = custom ?? defaultCover;

  const goToContent = () => {
    const el = ref.current;
    if (!el) return;
    const header = document.querySelector<HTMLElement>('.site-header');
    window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight ?? 0) });
  };

  return (
    <section ref={ref} className="cover">
      <div className="cover-bg" aria-hidden>
        {/* Espera o conteúdo para não piscar a foto padrão antes da foto cadastrada. */}
        {!loading && (
          <img
            key={photo}
            src={photo}
            alt=""
            className={['cover-photo', !custom && 'is-default', loadedSrc === photo && 'is-loaded'].filter(Boolean).join(' ')}
            decoding="async"
            onLoad={() => setLoadedSrc(photo)}
            onError={() => {
              if (custom) setFailedSrc(custom);
            }}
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
  const names = Array.from(new Set(services.map((s) => s.name.trim()).filter(Boolean))).slice(0, 6);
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

/** Procedimento em destaque: foto alta, número e informações sem caixa. */
function ServiceTile({ service, index, demo }: { service: Service; index: number; demo?: boolean }) {
  const to = demo ? '/agendar' : `/agendar?servico=${service.id}`;
  return (
    <Reveal className="svc" delay={index * 110}>
      <Link to={to} className="svc-media" tabIndex={-1} aria-hidden>
        <Photo src={service.image_url} alt="" seed={index} demoLabel={service.image_url ? null : 'Imagem ilustrativa'} />
        <span className="svc-num">{String(index + 1).padStart(2, '0')}</span>
        {demo && <span className="badge badge-demo">Exemplo</span>}
      </Link>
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
    </Reveal>
  );
}

function FeaturedServices() {
  const { services, isDemo, loading } = usePublicServices();
  const featured = services.filter((s) => s.featured);
  const list = (featured.length ? featured : services).slice(0, 3);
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
            ? [0, 1, 2].map((i) => <Skeleton key={i} h={520} r={28} />)
            : list.map((s, i) => <ServiceTile key={s.id} service={s} index={i} demo={isDemo} />)}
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

function About() {
  const { content } = useSiteContent();
  const a = content.about;
  const firstName = a.name.trim().split(/\s+/)[0];
  return (
    <section className="section home-about">
      <div className="container about-grid">
        <Reveal className="about-media">
          <span className="about-frame" aria-hidden />
          <div className="arch">
            <Photo src={a.photo} alt={a.name} seed={3} />
          </div>
          <Seal role={a.role} studio={content.studioName} />
        </Reveal>
        <Reveal className="about-copy" delay={120}>
          <span className="eyebrow">A profissional</span>
          <h2>{a.title}</h2>
          <p className="about-text pre-line">{a.text}</p>
          <div className="about-foot">
            <div className="signature">
              {a.name}
              <small>{a.role}</small>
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
  const photos = [s.photos[0] ?? null, s.photos[1] ?? null];
  return (
    <section className="section section-nude home-space">
      <div className="container space-grid">
        <Reveal className="space-copy">
          <span className="eyebrow">O espaço</span>
          <h2>{s.title}</h2>
          <p className="pre-line">{s.text}</p>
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
        </Reveal>
        <Reveal className="space-photos" delay={120}>
          {photos.map((p, i) => (
            <div key={i} className={i === 0 ? 'space-photo main' : 'space-photo side'}>
              <Photo src={p} alt={`Espaço do ${content.studioName}`} seed={i + 5} />
            </div>
          ))}
        </Reveal>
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
