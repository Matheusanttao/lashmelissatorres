import type { SVGProps } from 'react';
import { CalendarCheck, Clock, Mail, MapPin, Navigation } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { instagramHandle, instagramUrl } from '@/lib/content';
import { whatsappLink } from '@/lib/whatsapp';
import { formatPhone, todayKey, weekday, WEEKDAYS } from '@/lib/format';
import type { PublicWorkingHours } from '@/lib/types';
import { InstagramIcon } from '@/components/ui/Brand';
import { WHATSAPP_GREETING } from '../PublicLayout';
import { Reveal } from '../parts';
import { BrandMark, Eyebrow, Pill, Script, Swirls } from './kit';

/** Ícone do WhatsApp em traço fino (o lucide não tem a marca). */
function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M3.6 20.4l1.25-3.95A8.6 8.6 0 1 1 8.1 19.5l-4.5.9Z" />
      <path d="M9.1 8.3c.1-.4.4-.7.8-.7h.5c.3 0 .5.2.6.4l.6 1.5c.1.3 0 .6-.2.8l-.5.5a6 6 0 0 0 2.8 2.8l.5-.5c.2-.2.5-.3.8-.2l1.5.6c.2.1.4.3.4.6v.5c0 .4-.3.7-.7.8a6.5 6.5 0 0 1-7.1-7.1Z" />
    </svg>
  );
}

/** Horários de exemplo, usados enquanto a agenda não tem horários cadastrados. */
const DEMO_HOURS: PublicWorkingHours[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  weekday: d,
  is_working: d >= 2,
  start_time: '09:00',
  end_time: d === 6 ? '15:00' : '18:00',
}));

/** Agrupa dias seguidos com o mesmo horário: "Terça a sexta". Segunda primeiro. */
function groupHours(hours: PublicWorkingHours[]) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const rows: { days: number[]; label: string; off: boolean }[] = [];
  for (const d of order) {
    const h = hours.find((x) => x.weekday === d);
    const label = h?.is_working ? `${h.start_time} – ${h.end_time}` : 'Fechado';
    const last = rows[rows.length - 1];
    if (last && last.label === label) last.days.push(d);
    else rows.push({ days: [d], label, off: !h?.is_working });
  }
  return rows.map((r) => {
    const lastDay = WEEKDAYS[r.days[r.days.length - 1]].toLocaleLowerCase('pt-BR');
    const title = r.days.length === 1 ? WEEKDAYS[r.days[0]] : `${WEEKDAYS[r.days[0]]} a ${lastDay}`;
    return { ...r, title };
  });
}

/** Lista de horários com o dia de hoje em destaque e o aviso do painel. */
function Hours() {
  const { workingHours, content } = useSiteContent();
  const hours = workingHours.length ? workingHours : DEMO_HOURS;
  const today = weekday(todayKey());
  return (
    <>
      <ul className="mt-hours">
        {groupHours(hours).map((r) => {
          const isToday = r.days.includes(today);
          return (
            <li
              key={r.title}
              className={['mt-hours-row', isToday && 'is-today', r.off && 'is-off'].filter(Boolean).join(' ')}
              aria-current={isToday ? 'date' : undefined}
            >
              <span className="mt-hours-day">
                {r.title}
                {isToday && <span className="mt-hours-badge">Hoje</span>}
              </span>
              <span className="mt-hours-time tabular">{r.label}</span>
            </li>
          );
        })}
      </ul>
      {content.hoursNote && <p className="mt-hours-note">{content.hoursNote}</p>}
    </>
  );
}

/**
 * Seção de contato ("Vamos marcar o seu momento?"). Não está no print: segue o
 * mesmo visual. À esquerda, cartão vinho com o convite e os botões; à direita,
 * "Onde me encontrar" (só o que estiver cadastrado) e o horário de atendimento.
 */
export function Contact() {
  const { content, autoApprove } = useSiteContent();
  const c = content.contact;
  const name = content.about.name.trim() || content.studioName.trim();
  const role = content.about.role.trim();
  const wa = c.whatsapp ? whatsappLink(c.whatsapp, WHATSAPP_GREETING) : '';
  // Link do mapa: o cadastrado no painel ou, sem ele, uma busca pelo endereço.
  const mapHref = c.mapsUrl || (c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.address} ${c.city}`)}` : '');
  // Sem nenhum contato cadastrado, o cartão "Onde me encontrar" não aparece vazio.
  const hasInfo = !!(c.address || c.whatsapp || c.instagram || c.email);

  return (
    <section
      data-section="contact"
      id="contato"
      className="mt-section mt-light mt-contact"
      aria-labelledby="mt-contact-title"
    >
      <Swirls className="mt-contact-swirls" />
      <div className={['container', 'mt-contact-grid', !hasInfo && 'no-info'].filter(Boolean).join(' ')}>
        {/* Convite em vinho, com o monograma aceso como letreiro */}
        <Reveal className="mt-dark mt-contact-cta">
          <Swirls className="mt-contact-cta-swirls" />
          {/* Mesma marca do cabeçalho e do rodapé: logo enviado ou monograma aceso */}
          <span className="mt-contact-mark">
            <BrandMark name={content.studioName} logoUrl={content.logo} size={60} glow />
          </span>
          <div className="mt-contact-copy">
            <Eyebrow>Contato</Eyebrow>
            {/* Espaço fixo em "o seu": o artigo não fica sozinho no fim da linha */}
            <h2 id="mt-contact-title" className="mt-title">
              Vamos marcar o{' '}seu <Script>momento</Script>?
            </h2>
            <p className="mt-text">
              {c.whatsapp
                ? 'Reserve online em poucos cliques ou chame no WhatsApp para tirar qualquer dúvida.'
                : 'Reserve online em poucos cliques, no dia e no horário que forem melhores para você.'}
            </p>
            <div className="mt-contact-pills">
              <Pill variant="rose" calendar to="/agendar">
                Agendar meu horário
              </Pill>
              {wa && (
                <Pill variant="outline-light" href={wa} arrow={false} className="mt-contact-wa">
                  <WhatsAppIcon className="mt-contact-wa-icon" />
                  WhatsApp
                </Pill>
              )}
            </div>
            <p className="mt-contact-confirm">
              <CalendarCheck aria-hidden />
              {autoApprove
                ? 'Escolha um horário livre e a reserva é confirmada na hora.'
                : 'Escolha um horário livre e a confirmação chega pelo WhatsApp.'}
            </p>
          </div>
          {/* Assinatura da profissional, como a do "Sobre mim" */}
          {name && (
            <div className="mt-contact-sign">
              <span className="mt-contact-sign-name">{name}</span>
              {role && <span className="mt-contact-sign-role">{role}</span>}
            </div>
          )}
        </Reveal>

        {hasInfo && (
          <Reveal className="mt-contact-card mt-contact-info" delay={90}>
            <div className="mt-contact-card-head">
              <h3>Onde me encontrar</h3>
              {mapHref && (
                <a className="mt-contact-route" href={mapHref} target="_blank" rel="noopener noreferrer">
                  <Navigation aria-hidden /> Como chegar
                </a>
              )}
            </div>
            <ul className="mt-contact-list">
              {c.address && (
                <li className="mt-contact-item is-wide">
                  <span className="mt-contact-ico"><MapPin aria-hidden /></span>
                  <div>
                    <small>Endereço</small>
                    {mapHref ? (
                      <a href={mapHref} target="_blank" rel="noopener noreferrer">
                        {c.address}
                        {c.city && <><br />{c.city}</>}
                      </a>
                    ) : (
                      <span>
                        {c.address}
                        {c.city && <><br />{c.city}</>}
                      </span>
                    )}
                  </div>
                </li>
              )}
              {c.whatsapp && (
                <li className="mt-contact-item">
                  <span className="mt-contact-ico"><WhatsAppIcon /></span>
                  <div>
                    <small>WhatsApp</small>
                    <a href={wa} target="_blank" rel="noopener noreferrer">{formatPhone(c.whatsapp)}</a>
                  </div>
                </li>
              )}
              {c.instagram && (
                <li className="mt-contact-item">
                  <span className="mt-contact-ico"><InstagramIcon /></span>
                  <div>
                    <small>Instagram</small>
                    <a href={instagramUrl(c.instagram)} target="_blank" rel="noopener noreferrer">
                      {instagramHandle(c.instagram)}
                    </a>
                  </div>
                </li>
              )}
              {c.email && (
                <li className="mt-contact-item is-wide">
                  <span className="mt-contact-ico"><Mail aria-hidden /></span>
                  <div>
                    <small>E-mail</small>
                    <a href={`mailto:${c.email}`}>{c.email}</a>
                  </div>
                </li>
              )}
            </ul>
          </Reveal>
        )}

        <Reveal className="mt-contact-card mt-contact-hours" delay={180}>
          <div className="mt-contact-card-head">
            <h3>Horário de atendimento</h3>
            <span className="mt-contact-ico is-small" aria-hidden><Clock /></span>
          </div>
          <Hours />
        </Reveal>
      </div>
    </section>
  );
}
