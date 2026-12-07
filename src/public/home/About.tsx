import { useId } from 'react';
import { Heart } from 'lucide-react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { instagramUrl } from '@/lib/content';
import { Photo } from '@/components/ui/Brand';
import { Reveal } from '../parts';
import { Eyebrow, Monogram, PalmLeaf, Pill, ScriptLast } from './kit';

/**
 * Selo redondo que fica sobre a borda do arco: disco creme com o texto
 * girando em volta (função • estúdio •) e um coração no centro.
 * É decorativo: o mesmo texto aparece ao lado, na assinatura.
 */
function Seal({ role, studio }: { role: string; studio: string }) {
  const id = useId().replace(/:/g, '');
  // Espaços fixos: o SVG descartaria o espaço do fim, colando o texto no ponto.
  const sep = ' • ';
  const parts = [role, studio].map((p) => p.trim()).filter(Boolean);
  let text = parts.length ? parts.join(sep) + sep : '';
  // Texto comprido demais não cabe na volta: fica só a função.
  if (text.length > 40 && parts[0]) text = parts[0] + sep;
  // Texto curto se repete até completar a volta.
  while (text && text.length < 26) text += text;
  text = text.toLocaleUpperCase('pt-BR');
  return (
    <div className="mt-about-seal" aria-hidden>
      {text && (
        <svg className="mt-about-seal-ring" viewBox="0 0 120 120">
          <defs>
            <path id={`seal${id}`} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
          </defs>
          <text>
            <textPath href={`#seal${id}`} textLength="274" lengthAdjust="spacing">
              {text}
            </textPath>
          </text>
        </svg>
      )}
      <Heart className="mt-about-seal-heart" strokeWidth={1.4} />
    </div>
  );
}

/**
 * Seção "Sobre mim": à esquerda um nicho em arco (parede rosada, fundo vinho
 * com paredes laterais acobreadas e o monograma em neon, ou a foto enviada
 * no painel); à direita o texto, a assinatura e o botão.
 */
export function About() {
  const { content } = useSiteContent();
  const a = content.about;
  // Sem o nome da profissional, assina com o nome do estúdio.
  const name = a.name.trim() || content.studioName.trim();
  const role = a.role.trim();
  const instagram = content.contact.instagram.trim();

  return (
    <section data-section="about" id="sobre" className="mt-section mt-light mt-about" aria-labelledby="sobre-titulo">
      <div className="container mt-about-grid">
        <Reveal className="mt-about-media">
          <div className="mt-about-stage">
            {/* Parede rosada que sai da borda da tela e passa por trás do arco */}
            <span className="mt-about-wall" aria-hidden />
            <span className="mt-about-palm" aria-hidden>
              <PalmLeaf className="is-a" />
              <PalmLeaf className="is-b" />
            </span>
            <div className="mt-about-arch">
              <div className="mt-about-niche">
                <span className="mt-about-side is-left" aria-hidden />
                <span className="mt-about-side is-right" aria-hidden />
                <div className={['mt-about-panel', a.photo && 'has-photo'].filter(Boolean).join(' ')}>
                  {a.photo ? (
                    <Photo src={a.photo} alt={role ? `${name}, ${role.toLocaleLowerCase('pt-BR')}` : name} seed={3} />
                  ) : (
                    // Sem foto: letreiro com o monograma aceso, o nome e a função.
                    // Escondido dos leitores de tela porque a assinatura ao lado diz o mesmo.
                    <div className="mt-about-sign" aria-hidden>
                      <Monogram name={name} glow outline size={150} className="mt-about-sign-mark" />
                      <span className="mt-about-sign-name">{name}</span>
                      {role && <span className="mt-about-sign-role">{role}</span>}
                    </div>
                  )}
                </div>
                <span className="mt-about-vault" aria-hidden />
              </div>
            </div>
            <Seal role={role} studio={content.studioName} />
          </div>
        </Reveal>

        <Reveal className="mt-about-copy" delay={120}>
          <Eyebrow line={false}>Sobre mim</Eyebrow>
          <h2 id="sobre-titulo" className="mt-title mt-about-title">
            <ScriptLast text={a.title} />
          </h2>
          <span className="mt-about-rule" aria-hidden />
          <p className="mt-text mt-about-text">{a.text}</p>
          <div className="mt-about-foot">
            <div className="mt-about-sig">
              <span className="mt-about-sig-name">{name}</span>
              {role && <span className="mt-about-sig-role">{role}</span>}
            </div>
            {instagram ? (
              <Pill variant="outline-dark" small href={instagramUrl(instagram)}>
                Conheça mais sobre mim
              </Pill>
            ) : (
              <Pill variant="outline-dark" small to="/galeria">
                Conheça mais sobre mim
              </Pill>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
