import { Link } from 'react-router-dom';
import { ArrowRight, Heart } from 'lucide-react';
import { usePublicServices } from '@/hooks/usePublicData';
import type { Service } from '@/lib/types';
import { Photo } from '@/components/ui/Brand';
import { Skeleton } from '@/components/ui/Feedback';
import { Reveal } from '../parts';
import { Eyebrow, Script } from './kit';

/**
 * Seção "Nossos serviços" da página inicial, como no print: título à
 * esquerda, frase com fio rosé à direita e até três cartões com foto,
 * número, nome, descrição e "Saiba mais". Com três cartões, o do meio fica
 * em vinho com o selo "Mais escolhido".
 */
export function Services() {
  const { services, isDemo, loading } = usePublicServices();
  // Destaques marcados no painel; sem nenhum, os primeiros da lista.
  const featured = services.filter((s) => s.featured);
  const list = (featured.length ? featured : services).slice(0, 3);
  const count = loading ? 3 : list.length;

  return (
    <section data-section="services" id="servicos" className="mt-section mt-light mt-svc" aria-labelledby="mt-svc-title">
      <div className="container">
        <div className="mt-svc-head">
          <div className="mt-svc-heading">
            <Eyebrow>Nossos serviços</Eyebrow>
            <h2 id="mt-svc-title" className="mt-title mt-svc-title">
              Técnicas para cada <Script>olhar</Script>
            </h2>
          </div>
          <div className="mt-svc-intro">
            <p className="mt-text">
              Da naturalidade ao efeito marcante, encontre a técnica ideal para você se sentir ainda mais confiante.
            </p>
            <span className="mt-svc-rule" aria-hidden />
          </div>
        </div>

        {count > 0 && (
          // Um Reveal só para a fileira; cada cartão usa a classe "on-scroll" do
          // site e sobe em sequência quando a fileira aparece (via CSS). Assim,
          // no carrossel do celular, cartões fora da tela não ficam em branco.
          <Reveal className="mt-svc-reveal">
            <ul className={`mt-svc-track count-${count}`} role="list" aria-busy={loading || undefined}>
              {loading
                ? [0, 1, 2].map((i) => (
                    <li key={i} className="mt-svc-item">
                      <div className="mt-svc-card is-skeleton" aria-hidden>
                        <Skeleton h="100%" r={16} />
                        <div className="mt-svc-body">
                          <Skeleton h={34} w={58} r={8} />
                          <Skeleton h={20} w="70%" r={8} />
                          <Skeleton h={14} w="92%" r={6} />
                          <Skeleton h={14} w="64%" r={6} />
                        </div>
                      </div>
                    </li>
                  ))
                : list.map((s, i) => (
                    <li key={s.id} className="mt-svc-item on-scroll">
                      {/* O destaque em vinho só faz sentido com o trio completo */}
                      <ServiceCard service={s} index={i} demo={isDemo} highlight={list.length === 3 && i === 1} />
                    </li>
                  ))}
            </ul>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function ServiceCard({ service, index, demo, highlight }: { service: Service; index: number; demo: boolean; highlight: boolean }) {
  const to = demo ? '/agendar' : `/agendar?servico=${service.id}`;
  const num = String(index + 1).padStart(2, '0');
  return (
    <article className={['mt-svc-card', highlight && 'is-highlight'].filter(Boolean).join(' ')}>
      <div className="mt-svc-photo">
        <Photo src={service.image_url} alt="" seed={index} demoLabel={null} />
        {demo && <span className="mt-svc-demo">Exemplo</span>}
      </div>
      <div className="mt-svc-body">
        <span className="mt-svc-num" aria-hidden>
          {num}
        </span>
        <h3 className="mt-svc-name">{service.name}</h3>
        {highlight && (
          <span className="mt-svc-badge">
            Mais escolhido <Heart aria-hidden />
          </span>
        )}
        {service.description && <p className="mt-svc-desc">{service.description}</p>}
        {/* O link cobre o cartão inteiro (::after), então todo ele é clicável */}
        <Link to={to} className="mt-svc-link">
          Saiba mais<span className="sr-only"> sobre {service.name}</span>
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </article>
  );
}
