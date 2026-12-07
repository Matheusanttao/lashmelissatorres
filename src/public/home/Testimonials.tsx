import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Star } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import type { Testimonial } from '@/lib/content';
import { Reveal } from '../parts';
import { Eyebrow, Swirls, initialsOf } from './kit';

/** Tira aspas que a cliente já tenha digitado, para não ficarem duplicadas. */
function cleanQuote(text: string): string {
  return text.trim().replace(/^["“”'‘’«»]+|["“”'‘’«»]+$/g, '').trim();
}

/** Foto da cliente ou, sem ela (ou se a imagem falhar), as iniciais em rosé. */
function Avatar({ name, photo }: { name: string; photo?: string | null }) {
  const [failed, setFailed] = useState(false);
  if (photo && !failed) {
    return (
      <span className="mt-tst-avatar">
        {/* O nome aparece logo ao lado: a foto é decorativa para leitores de tela */}
        <img src={photo} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span className="mt-tst-avatar is-initials" aria-hidden>
      {initialsOf(name) || '♥'}
    </span>
  );
}

function Stars() {
  return (
    <span className="mt-tst-stars" role="img" aria-label="Avaliação: 5 de 5 estrelas">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} aria-hidden fill="currentColor" strokeWidth={1.25} />
      ))}
    </span>
  );
}

function Card({ t, demo }: { t: Testimonial; demo: boolean }) {
  return (
    <figure className="mt-tst-card">
      {demo && <span className="mt-tst-demo">Exemplo</span>}
      <Avatar name={t.name} photo={t.photo} />
      <blockquote className="mt-tst-quote">
        <p>“{cleanQuote(t.text)}”</p>
      </blockquote>
      <Stars />
      <figcaption className="mt-tst-who">
        <span className="mt-tst-name">{t.name}</span>
        {t.service?.trim() && <span className="mt-tst-service">{t.service}</span>}
      </figcaption>
    </figure>
  );
}

/**
 * Depoimentos: título à esquerda, setas à direita e um carrossel com rolagem
 * por encaixe (3 cartões no computador, 2 no tablet, 1 no celular). Funciona
 * com toque, trackpad e teclado; sem depoimentos, a seção não aparece.
 * As setas aparecem sempre (como no print): com cartões escondidos elas rolam
 * (e voltam ao começo no fim); quando todos cabem, elas giram a ordem.
 */
export function Testimonials() {
  const { content, isDemo } = useSiteContent();
  const list = content.testimonials.filter((t) => t.text?.trim());

  const trackRef = useRef<HTMLUListElement>(null);
  // overflow = há cartões fora da vista; start/end = rolagem encostada nas pontas
  const [nav, setNav] = useState({ overflow: false, start: true, end: true });
  // Quantas posições a lista foi girada pelas setas (quando todos os cartões cabem)
  const [offset, setOffset] = useState(0);

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = { overflow: max > 2, start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2 };
    setNav((s) => (s.overflow === next.overflow && s.start === next.start && s.end === next.end ? s : next));
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [measure, list.length]);

  /**
   * Avança ou volta um cartão. Com cartões fora da vista, rola (e nas pontas
   * volta ao outro extremo); com todos à vista, gira a ordem dos cartões.
   */
  function go(dir: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    if (!nav.overflow) {
      setOffset((o) => o + dir);
      return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';
    if (dir > 0 && nav.end) return el.scrollTo({ left: 0, behavior });
    if (dir < 0 && nav.start) return el.scrollTo({ left: el.scrollWidth, behavior });
    const slide = el.querySelector<HTMLElement>('.mt-tst-slide');
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const step = slide ? slide.offsetWidth + gap : el.clientWidth;
    el.scrollBy({ left: dir * step, behavior });
  }

  if (!list.length) return null;

  // Ordem exibida: girada pelas setas quando todos os cartões cabem na tela
  const n = list.length;
  const shift = ((offset % n) + n) % n;
  const shown = nav.overflow ? list.map((t, i) => ({ t, i })) : list.map((_, k) => ({ t: list[(k + shift) % n], i: (k + shift) % n }));

  return (
    <section data-section="testimonials" id="depoimentos" className="mt-section mt-light mt-tst" aria-labelledby="mt-tst-title">
      {/* Fio claro e curvo no alto, como a divisa suave do print */}
      <svg className="mt-tst-sheen" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden>
        <path d="M0 30 C 360 14, 760 8, 1100 12 S 1380 22, 1440 18 L1440 60 L0 60 Z" fill="url(#mt-tst-sheen-fill)" />
        <path d="M0 30 C 360 14, 760 8, 1100 12 S 1380 22, 1440 18" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <defs>
          <linearGradient id="mt-tst-sheen-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <Swirls className="mt-tst-swirls" />

      <div className="container">
        <Reveal className="mt-tst-head">
          <div className="mt-tst-titles">
            <Eyebrow line={false}>Depoimentos</Eyebrow>
            <h2 id="mt-tst-title" className="mt-title">O que nossas clientes dizem</h2>
          </div>
          {n > 1 && (
            <div className="mt-tst-nav">
              <button type="button" className="mt-tst-arrow" aria-label="Depoimento anterior" onClick={() => go(-1)}>
                <ArrowLeft aria-hidden />
              </button>
              <button type="button" className="mt-tst-arrow" aria-label="Próximo depoimento" onClick={() => go(1)}>
                <ArrowRight aria-hidden />
              </button>
            </div>
          )}
        </Reveal>

        <Reveal delay={110} className="mt-tst-viewport">
          <ul
            ref={trackRef}
            className="mt-tst-track"
            role="list"
            aria-label="Depoimentos de clientes"
            // Rolável pelo teclado (setas) quando há cartões escondidos
            tabIndex={nav.overflow ? 0 : undefined}
          >
            {shown.map(({ t, i }) => (
              // A chave muda ao girar: o cartão entra de novo, com um leve esmaecer
              <li key={nav.overflow ? i : `${shift}-${i}`} className={['mt-tst-slide', offset !== 0 && !nav.overflow && 'is-in'].filter(Boolean).join(' ')}>
                <Card t={t} demo={isDemo} />
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
