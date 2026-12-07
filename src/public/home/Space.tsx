import { Heart } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { Photo } from '@/components/ui/Brand';
import { Reveal } from '../parts';
import { BrandMark, Eyebrow, Pill, ScriptLast } from './kit';

/**
 * Seção "Seu momento": texto do espaço (cadastrado no painel) à esquerda e a
 * primeira foto do ambiente à direita. Sem foto, mostra um cartão vinho com a
 * marca acesa em neon, lembrando o letreiro da parede do estúdio.
 */
export function Space() {
  const { content } = useSiteContent();
  const space = content.space;
  const photo = space.photos.find(Boolean);

  return (
    <section data-section="space" className="mt-section mt-light mt-space" aria-labelledby="mt-space-title">
      <div className="container mt-space-grid">
        <Reveal className="mt-space-copy">
          <Eyebrow>Seu momento</Eyebrow>
          <h2 id="mt-space-title" className="mt-title">
            <ScriptLast text={space.title} />
          </h2>
          {space.text && <p className="mt-text mt-space-text">{space.text}</p>}
          <Pill variant="wine" calendar to="/agendar">
            Agendar meu horário
          </Pill>
        </Reveal>

        <Reveal className="mt-space-media" delay={120}>
          {photo ? (
            <figure className="mt-space-frame">
              <Photo src={photo} alt={`Espaço do ${content.studioName}`} />
            </figure>
          ) : (
            // Decorativo: a marca já aparece no cabeçalho com o nome por extenso
            <div className="mt-space-frame is-fallback" aria-hidden="true">
              <span className="mt-space-glow" />
              <span className="mt-space-neon">
                <BrandMark name={content.studioName} logoUrl={content.logo} glow outline size={92} />
                <Heart className="mt-space-heart" strokeWidth={1.4} />
              </span>
              <span className="mt-space-name">{content.studioName}</span>
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
