import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarHeart, Heart, Leaf, MessageCircle, ShieldCheck, Clock } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { usePublicGallery, usePublicServices } from '@/hooks/usePublicData';
import { whatsappLink } from '@/lib/whatsapp';
import { Photo } from '@/components/ui/Brand';
import { ButtonAnchor, ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { ContactSection, HowItWorks, Reveal, SectionHead, ServiceCard, Testimonials } from '../parts';
import { DemoGallery, GalleryGrid } from '../GalleryView';
import { WHATSAPP_GREETING } from '../PublicLayout';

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

/** Pontos dos cílios ao longo da pálpebra (curva quadrática). */
const LID = { x0: 170, y0: 352, cx: 300, cy: 468, x1: 430, y1: 352 };
const LASHES = Array.from({ length: 13 }, (_, i) => {
  const t = 0.05 + (i / 12) * 0.9;
  const u = 1 - t;
  const x = u * u * LID.x0 + 2 * u * t * LID.cx + t * t * LID.x1;
  const y = u * u * LID.y0 + 2 * u * t * LID.cy + t * t * LID.y1;
  // Tangente e normal (apontando para fora da pálpebra).
  const tx = 2 * u * (LID.cx - LID.x0) + 2 * t * (LID.x1 - LID.cx);
  const ty = 2 * u * (LID.cy - LID.y0) + 2 * t * (LID.y1 - LID.cy);
  const len = Math.hypot(tx, ty);
  const nx = -ty / len;
  const ny = tx / len;
  const size = 30 + Math.sin(t * Math.PI) * 26;
  const curl = (t - 0.5) * size * 0.9;
  const ex = x + nx * size + (tx / len) * curl;
  const ey = y + ny * size + (ty / len) * curl;
  const qx = x + nx * size * 0.6;
  const qy = y + ny * size * 0.6;
  const f = (n: number) => n.toFixed(1);
  return `M${f(x)} ${f(y)}Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}`;
});

const STAR = 'M0-10C1.2-3 3-1.2 10 0 3 1.2 1.2 3 0 10-1.2 3-3 1.2-10 0-3-1.2-1.2-3 0-10Z';
const STARS = [
  { x: 470, y: 210, s: 1.1, d: 0 },
  { x: 128, y: 268, s: 0.7, d: 1.4 },
  { x: 520, y: 470, s: 0.55, d: 2.3 },
  { x: 205, y: 150, s: 0.45, d: 0.8 },
];

/** Arte da capa usada enquanto não há foto: arco, pálpebra com cílios e brilhos. */
function CoverArt() {
  return (
    <svg className="cover-art" viewBox="0 0 600 700" preserveAspectRatio="xMidYMax meet" aria-hidden>
      <defs>
        <linearGradient id="cover-arch-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset=".6" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="cover-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff" stopOpacity=".34" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path className="cover-arch-outer" d="M48 700V290a252 252 0 0 1 504 0v410" />
      <path className="cover-arch" d="M86 700V292a214 214 0 0 1 428 0v408Z" fill="url(#cover-arch-fill)" />
      <circle cx="300" cy="380" r="190" fill="url(#cover-glow)" />
      <g className="cover-lash">
        <path pathLength={1} d={`M${LID.x0} ${LID.y0}Q${LID.cx} ${LID.cy} ${LID.x1} ${LID.y1}`} strokeWidth="2.6" />
        {LASHES.map((d, i) => (
          <path key={i} pathLength={1} d={d} strokeWidth="1.7" style={{ animationDelay: `${0.9 + i * 0.05}s` }} />
        ))}
      </g>
      <g className="cover-stars">
        {STARS.map((s, i) => (
          <g key={i} transform={`translate(${s.x} ${s.y}) scale(${s.s})`}>
            <path d={STAR} style={{ animationDelay: `${s.d}s` }} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Capa da página inicial: ocupa a tela inteira, com foto ou com a arte da marca. */
function Cover() {
  const { content } = useSiteContent();
  const ref = useRef<HTMLElement>(null);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = content.heroImage && !photoFailed ? content.heroImage : null;

  useEffect(() => {
    setPhotoLoaded(false);
    setPhotoFailed(false);
  }, [content.heroImage]);

  const goToContent = () => {
    const el = ref.current;
    if (!el) return;
    const header = document.querySelector<HTMLElement>('.site-header');
    window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight ?? 0) });
  };

  return (
    <section ref={ref} className={`cover ${photo ? 'has-photo' : 'has-art'}`}>
      <div className="cover-bg" aria-hidden>
        {photo && (
          <img
            src={photo}
            alt=""
            className={`cover-photo ${photoLoaded ? 'is-loaded' : ''}`}
            decoding="async"
            onLoad={() => setPhotoLoaded(true)}
            onError={() => setPhotoFailed(true)}
          />
        )}
      </div>

      {!photo && (
        <div className="cover-visual">
          <CoverArt />
          <div className="float-card cover-card">
            <span className="icon-circle"><CalendarHeart aria-hidden /></span>
            <span>
              <strong>Agenda online</strong>
              horários livres em tempo real
            </span>
          </div>
        </div>
      )}

      <div className="container cover-inner">
        <div className="cover-copy">
          <span className="cover-eyebrow">{content.studioName}</span>
          <h1>
            <Tagline text={content.tagline} />
          </h1>
          {content.heroText && <p className="cover-text">{content.heroText}</p>}
          <div className="cover-actions">
            <ButtonLink to="/agendar" variant="light" size="lg" icon={<CalendarHeart />}>
              Agendar meu horário
            </ButtonLink>
            {content.contact.whatsapp && (
              <ButtonAnchor
                variant="glass"
                size="lg"
                href={whatsappLink(content.contact.whatsapp, WHATSAPP_GREETING)}
                target="_blank"
                rel="noopener noreferrer"
                icon={<MessageCircle />}
              >
                Falar no WhatsApp
              </ButtonAnchor>
            )}
          </div>
          <div className="cover-trust">
            <span><ShieldCheck aria-hidden /> Materiais hipoalergênicos</span>
            <span><Leaf aria-hidden /> Biossegurança</span>
            <span><Heart aria-hidden /> Atendimento individual</span>
          </div>
        </div>
      </div>

      <button type="button" className="cover-scroll" onClick={goToContent} aria-label="Ir para o conteúdo">
        <span>Conheça</span>
        <span className="cover-scroll-line" aria-hidden />
      </button>
    </section>
  );
}

function FeaturedServices() {
  const { services, isDemo, loading } = usePublicServices();
  const featured = services.filter((s) => s.featured);
  const list = (featured.length ? featured : services).slice(0, 3);
  return (
    <section className="section section-blush">
      <div className="container">
        <SectionHead
          eyebrow="Procedimentos"
          title={<>Técnicas para cada <em className="script">olhar</em></>}
          text="Do efeito mais natural ao mais marcante, cada aplicação é desenhada para o formato dos seus olhos."
          center
        />
        {loading ? (
          <div className="services-grid">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} h={420} r={24} />
            ))}
          </div>
        ) : (
          <div className="services-grid">
            {list.map((s, i) => (
              <ServiceCard key={s.id} service={s} index={i} demo={isDemo} />
            ))}
          </div>
        )}
        <div className="section-foot">
          <ButtonLink to="/servicos" variant="secondary" iconRight={<ArrowRight />}>
            Ver todos os serviços e preços
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

function About() {
  const { content } = useSiteContent();
  const a = content.about;
  return (
    <section className="section">
      <div className="container about-grid">
        <Reveal className="about-media">
          <div className="arch">
            <Photo src={a.photo} alt={a.name} seed={3} />
          </div>
        </Reveal>
        <Reveal className="about-copy" delay={120}>
          <span className="eyebrow">A profissional</span>
          <h2>{a.title}</h2>
          <p className="pre-line">{a.text}</p>
          <div className="signature">
            {a.name}
            <small>{a.role}</small>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Space() {
  const { content } = useSiteContent();
  const s = content.space;
  const photos = [s.photos[0] ?? null, s.photos[1] ?? null];
  return (
    <section className="section section-nude">
      <div className="container space-grid">
        <div className="stack" style={{ '--gap': '20px' } as React.CSSProperties}>
          <span className="eyebrow">O espaço</span>
          <h2>{s.title}</h2>
          <p className="muted pre-line">{s.text}</p>
          <div className="values">
            <div className="value">
              <span className="icon-circle"><ShieldCheck aria-hidden /></span>
              <div>
                <strong>Higiene em cada detalhe</strong>
                <span>Materiais esterilizados e descartáveis a cada atendimento.</span>
              </div>
            </div>
            <div className="value">
              <span className="icon-circle"><Clock aria-hidden /></span>
              <div>
                <strong>Tempo só seu</strong>
                <span>Um atendimento por vez, sem pressa e sem espera.</span>
              </div>
            </div>
            <div className="value">
              <span className="icon-circle"><Heart aria-hidden /></span>
              <div>
                <strong>Conforto de verdade</strong>
                <span>Maca macia, mantinha e ambiente climatizado.</span>
              </div>
            </div>
          </div>
        </div>
        <Reveal className="space-photos" delay={120}>
          {photos.map((p, i) => (
            <div key={i}>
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
  const list = (featured.length >= 4 ? featured : items).slice(0, 8);
  return (
    <section className="section">
      <div className="container">
        <SectionHead
          eyebrow="Trabalhos realizados"
          title={<>Olhares que <em className="script">encantam</em></>}
          text="Alguns resultados de clientes que autorizaram o uso das imagens."
          center
        />
        {isLoading ? (
          <div className="gallery-grid preview">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} h={280} r={16} />
            ))}
          </div>
        ) : list.length ? (
          <GalleryGrid items={list} categories={data?.categories ?? []} preview />
        ) : (
          <DemoGallery count={4} preview />
        )}
        <div className="section-foot">
          <ButtonLink to="/galeria" variant="secondary" iconRight={<ArrowRight />}>
            Ver galeria completa
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Cover />
      <FeaturedServices />
      <HowItWorks />
      <About />
      <GalleryPreview />
      <Testimonials />
      <Space />
      <ContactSection />
    </>
  );
}
