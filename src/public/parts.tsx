import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CalendarCheck, CalendarHeart, ChevronRight, Clock, Heart, MapPin, MessageCircle, Mail, Navigation, Sparkles } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { instagramHandle, instagramUrl } from '@/lib/content';
import { whatsappLink } from '@/lib/whatsapp';
import { formatDuration, formatMoney, formatPhone, weekday, todayKey, WEEKDAYS, SERVICE_TYPE_LABEL } from '@/lib/format';
import type { PublicWorkingHours, Service } from '@/lib/types';
import { InstagramIcon as Instagram, Monogram, Ornament, Photo } from '@/components/ui/Brand';
import { ButtonAnchor, ButtonLink } from '@/components/ui/Button';
import { WHATSAPP_GREETING } from './PublicLayout';

/**
 * Mostra o elemento com um leve deslize quando ele entra na tela.
 * Sem IntersectionObserver (navegadores antigos), aparece direto.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return { ref, className: `on-scroll ${shown ? 'is-visible' : ''}` };
}

export function Reveal({ children, className, delay = 0, style }: { children: ReactNode; className?: string; delay?: number; style?: CSSProperties }) {
  const r = useReveal<HTMLDivElement>();
  return (
    <div ref={r.ref} className={[r.className, className].filter(Boolean).join(' ')} style={{ transitionDelay: delay ? `${delay}ms` : undefined, ...style }}>
      {children}
    </div>
  );
}

/** Estrela de quatro pontas, usada como separador delicado. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg className={['sparkle', className].filter(Boolean).join(' ')} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.5c.9 5.4 3.6 8.4 10.5 10.5-6.9 2.1-9.6 5.1-10.5 10.5-.9-5.4-3.6-8.4-10.5-10.5C8.4 9.9 11.1 6.9 12 1.5Z" fill="currentColor" />
    </svg>
  );
}

export function SectionHead({
  eyebrow,
  title,
  text,
  center,
  split,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  text?: ReactNode;
  center?: boolean;
  /** Título à esquerda e texto (com ação opcional) à direita, em estilo editorial. */
  split?: boolean;
  action?: ReactNode;
}) {
  const r = useReveal<HTMLDivElement>();
  if (split) {
    return (
      <div ref={r.ref} className={`section-head split ${r.className}`}>
        <div className="section-head-main">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        {(text || action) && (
          <div className="section-head-aside">
            {text && <p>{text}</p>}
            {action}
          </div>
        )}
      </div>
    );
  }
  return (
    <div ref={r.ref} className={`section-head ${center ? 'center' : ''} ${r.className}`}>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {center && <Ornament className="ornament" />}
      {text && <p>{text}</p>}
    </div>
  );
}

export function ServiceCard({ service, index = 0, demo }: { service: Service; index?: number; demo?: boolean }) {
  return (
    <article className="service-card reveal" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="service-media">
        {demo && <span className="badge badge-demo">Exemplo</span>}
        <Photo src={service.image_url} alt={service.name} seed={index} demoLabel={service.image_url ? null : 'Imagem ilustrativa'} />
      </div>
      <div className="service-body">
        <span className="badge badge-accent" style={{ alignSelf: 'flex-start' }}>
          {SERVICE_TYPE_LABEL[service.type]}
        </span>
        <h3>{service.name}</h3>
        {service.description && <p>{service.description}</p>}
        <div className="service-meta">
          <span>
            <Clock aria-hidden /> {formatDuration(service.duration_minutes)}
          </span>
          {service.maintenance_interval_days && service.type !== 'remocao' && (
            <span>
              <Sparkles aria-hidden /> Manutenção em ~{service.maintenance_interval_days} dias
            </span>
          )}
        </div>
        {service.maintenance_rules && <p className="small subtle">{service.maintenance_rules}</p>}
        <div className="service-foot">
          <div className="price">
            {service.price_is_from && <small>a partir de</small>}
            <strong>{formatMoney(service.price_cents)}</strong>
          </div>
          <ButtonLink
            to={demo ? '/agendar' : `/agendar?servico=${service.id}`}
            size="sm"
            icon={<CalendarHeart />}
            aria-label={`Agendar ${service.name}`}
          >
            Agendar
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

const DEMO_HOURS: PublicWorkingHours[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  weekday: d,
  is_working: d >= 2,
  start_time: '09:00',
  end_time: d === 6 ? '15:00' : '18:00',
}));

/** Agrupa dias consecutivos com o mesmo horário: "Terça a sexta". */
function groupHours(hours: PublicWorkingHours[]) {
  const order = [1, 2, 3, 4, 5, 6, 0]; // segunda primeiro
  const rows: { days: number[]; label: string; off: boolean }[] = [];
  for (const d of order) {
    const h = hours.find((x) => x.weekday === d);
    const label = h?.is_working ? `${h.start_time} – ${h.end_time}` : 'Fechado';
    const last = rows[rows.length - 1];
    if (last && last.label === label) last.days.push(d);
    else rows.push({ days: [d], label, off: !h?.is_working });
  }
  return rows.map((r) => {
    const names = r.days.map((d) => WEEKDAYS[d].toLowerCase());
    const title =
      r.days.length === 1 ? WEEKDAYS[r.days[0]] : `${WEEKDAYS[r.days[0]]} a ${names[names.length - 1]}`;
    return { ...r, title };
  });
}

export function HoursList() {
  const { workingHours, content } = useSiteContent();
  const hours = workingHours.length ? workingHours : DEMO_HOURS;
  const today = weekday(todayKey());
  return (
    <div>
      <div className="hours">
        {groupHours(hours).map((r) => (
          <div key={r.title} className={r.days.includes(today) ? 'today' : r.off ? 'off' : ''}>
            <span>{r.title}</span>
            <span className="tabular">{r.label}</span>
          </div>
        ))}
      </div>
      {content.hoursNote && <p className="small muted" style={{ marginTop: 12 }}>{content.hoursNote}</p>}
    </div>
  );
}

export function ContactSection() {
  const { content } = useSiteContent();
  const c = content.contact;
  const mapHref = c.mapsUrl || (c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.address} ${c.city}`)}` : '');
  // Sem nenhum contato cadastrado, o cartão "Onde me encontrar" não aparece vazio.
  const hasInfo = !!(c.address || c.whatsapp || c.instagram || c.email);
  return (
    <section className="section home-contact" id="contato">
      <div className="container">
        <SectionHead
          split
          eyebrow="Contato"
          title={<>Vamos marcar o seu <em className="script">momento</em>?</>}
          text={
            c.whatsapp
              ? 'Reserve online em poucos cliques ou chame no WhatsApp para tirar qualquer dúvida.'
              : 'Reserve online em poucos cliques, no dia e no horário que forem melhores para você.'
          }
        />
        <div className={`contact-grid ${hasInfo ? '' : 'no-info'}`}>
          <Reveal className="contact-cta">
            <Monogram name={content.studioName} size={40} tone="current" className="contact-cta-mark" />
            <h3>
              Seu horário está a poucos <em>cliques</em>
            </h3>
            <p>Escolha o procedimento, veja os horários livres e reserve na hora.</p>
            <div className="contact-cta-actions">
              <ButtonLink to="/agendar" variant="light" size="lg" icon={<CalendarHeart />}>
                Agendar meu horário
              </ButtonLink>
              {c.whatsapp && (
                <ButtonAnchor
                  variant="glass"
                  size="lg"
                  href={whatsappLink(c.whatsapp, WHATSAPP_GREETING)}
                  target="_blank"
                  rel="noopener noreferrer"
                  icon={<MessageCircle />}
                >
                  WhatsApp
                </ButtonAnchor>
              )}
            </div>
          </Reveal>
          {hasInfo && (
            <Reveal className="card contact-card info-card" delay={90}>
              <h3>Onde me encontrar</h3>
              <div className="contact-list">
                {c.address && (
                  <div className="contact-item wide">
                    <span className="icon-circle"><MapPin aria-hidden /></span>
                    <div>
                      <small>Endereço</small>
                      {mapHref ? (
                        <a href={mapHref} target="_blank" rel="noopener noreferrer">
                          {c.address}
                          {c.city && <><br />{c.city}</>}
                        </a>
                      ) : (
                        <span>{c.address}</span>
                      )}
                    </div>
                  </div>
                )}
                {c.whatsapp && (
                  <div className="contact-item">
                    <span className="icon-circle"><MessageCircle aria-hidden /></span>
                    <div>
                      <small>WhatsApp</small>
                      <a href={whatsappLink(c.whatsapp, WHATSAPP_GREETING)} target="_blank" rel="noopener noreferrer">
                        {formatPhone(c.whatsapp)}
                      </a>
                    </div>
                  </div>
                )}
                {c.instagram && (
                  <div className="contact-item">
                    <span className="icon-circle"><Instagram aria-hidden /></span>
                    <div>
                      <small>Instagram</small>
                      <a href={instagramUrl(c.instagram)} target="_blank" rel="noopener noreferrer">
                        {instagramHandle(c.instagram)}
                      </a>
                    </div>
                  </div>
                )}
                {c.email && (
                  <div className="contact-item wide">
                    <span className="icon-circle"><Mail aria-hidden /></span>
                    <div>
                      <small>E-mail</small>
                      <a href={`mailto:${c.email}`}>{c.email}</a>
                    </div>
                  </div>
                )}
              </div>
              {(mapHref || c.whatsapp) && (
                <div className="contact-actions">
                  {mapHref && (
                    <ButtonAnchor variant="soft" href={mapHref} target="_blank" rel="noopener noreferrer" icon={<Navigation />}>
                      Como chegar
                    </ButtonAnchor>
                  )}
                  {c.whatsapp && (
                    <ButtonAnchor
                      variant="secondary"
                      href={whatsappLink(c.whatsapp, WHATSAPP_GREETING)}
                      target="_blank"
                      rel="noopener noreferrer"
                      icon={<MessageCircle />}
                    >
                      Chamar no WhatsApp
                    </ButtonAnchor>
                  )}
                </div>
              )}
            </Reveal>
          )}
          <Reveal className="card contact-card hours-card" delay={180}>
            <h3 className="row" style={{ gap: 10 }}>
              <Clock size={22} color="var(--accent)" aria-hidden /> Horário de atendimento
            </h3>
            <HoursList />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/** Três passos do agendamento, refletindo se a agenda confirma sozinha. */
export function HowItWorks() {
  const { autoApprove } = useSiteContent();
  const steps = [
    {
      icon: Sparkles,
      title: 'Escolha o procedimento',
      text: 'Veja técnicas, duração e valores e escolha o efeito que combina com você.',
    },
    {
      icon: CalendarCheck,
      title: 'Reserve o seu horário',
      text: autoApprove
        ? 'Escolha um dia e um horário livre: a reserva é confirmada na hora.'
        : 'Escolha um dia e um horário livre. A confirmação chega pelo WhatsApp.',
    },
    {
      icon: Heart,
      title: 'Relaxe e saia linda',
      text: 'Deitada, de olhos fechados e sem pressa. Depois é só acordar pronta todos os dias.',
    },
  ];
  return (
    <section className="section how is-dark">
      <div className="container">
        <SectionHead
          split
          eyebrow="Como funciona"
          title={<>Agendar é <em className="script">simples</em></>}
          text="Em poucos minutos, sem troca de mensagens, você garante o seu horário."
          action={
            <ButtonLink to="/agendar" variant="light" size="lg" icon={<CalendarHeart />} iconRight={<ChevronRight />}>
              Ver horários livres
            </ButtonLink>
          }
        />
        <ol className="how-steps">
          {steps.map((s, i) => (
            <li key={s.title}>
              <Reveal className="how-step" delay={i * 110}>
                <span className="how-num" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                <span className="how-icon"><s.icon aria-hidden /></span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Depoimentos cadastrados no painel. Sem nenhum, a seção não aparece. */
export function Testimonials() {
  const { content, isDemo } = useSiteContent();
  const list = content.testimonials.filter((t) => t.text?.trim());
  if (!list.length) return null;
  return (
    <section className="section home-testimonials">
      <div className="container">
        <SectionHead eyebrow="Depoimentos" title={<>Quem já passou <em className="script">por aqui</em></>} center />
        <div className={`testimonials count-${Math.min(list.length, 3)}`}>
          {list.map((t, i) => (
            <Reveal key={i} delay={(i % 3) * 110}>
              <figure className="testimonial">
                {isDemo && <span className="badge badge-demo">Exemplo</span>}
                <span className="testimonial-mark" aria-hidden>“</span>
                <blockquote>{t.text}</blockquote>
                <figcaption>
                  <span className="avatar" aria-hidden>{t.name.trim().charAt(0).toUpperCase()}</span>
                  <span>
                    <strong>{t.name}</strong>
                    {t.service && <small>{t.service}</small>}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Faixa de chamada para agendar, usada no fim das páginas internas. */
export function CtaBand({ title, text }: { title?: ReactNode; text?: string }) {
  const { content } = useSiteContent();
  const r = useReveal<HTMLDivElement>();
  return (
    <section className="section tight">
      <div className="container">
        <div ref={r.ref} className={`cta-band ${r.className}`}>
          <div>
            <h2>{title ?? <>Pronta para o seu novo <em>olhar</em>?</>}</h2>
            <p>{text ?? 'Veja os horários livres e reserve em poucos cliques. Qualquer dúvida, é só chamar.'}</p>
          </div>
          <div className="cta-band-actions">
            <ButtonLink to="/agendar" size="lg" icon={<CalendarHeart />}>Agendar meu horário</ButtonLink>
            {content.contact.whatsapp && (
              <ButtonAnchor
                variant="secondary"
                size="lg"
                href={whatsappLink(content.contact.whatsapp, WHATSAPP_GREETING)}
                target="_blank"
                rel="noopener noreferrer"
                icon={<MessageCircle />}
              >
                WhatsApp
              </ButtonAnchor>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
