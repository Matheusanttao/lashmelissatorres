import { CalendarDays, Clock, Heart, type LucideIcon } from 'lucide-react';
import { Reveal } from '../parts';
import { Eyebrow, Pill, Script, Swirls, Wave } from './kit';

/** Os três passos do agendamento, na ordem do print. */
const STEPS: { icon: LucideIcon; text: string }[] = [
  { icon: CalendarDays, text: 'Escolha o procedimento ideal para você.' },
  { icon: Clock, text: 'Reserve o seu horário com facilidade.' },
  { icon: Heart, text: 'Relaxe e saia ainda mais confiante.' },
];

/**
 * Faixa vinho "Como funciona": chamada à esquerda e os três passos à direita,
 * separados por fios rosados. As bordas onduladas (creme) são desenhadas aqui
 * mesmo, por cima das pontas da faixa, para emendar com as seções claras.
 */
export function How() {
  return (
    <section data-section="how" className="mt-section mt-dark mt-how" aria-labelledby="mt-how-title">
      <Wave position="top" color="var(--cream-300)" flip />
      <Swirls className="mt-how-swirl is-left" />
      <Swirls className="mt-how-swirl is-right" />

      <div className="container mt-how-grid">
        <Reveal className="mt-how-intro">
          <Eyebrow>Como funciona</Eyebrow>
          <h2 id="mt-how-title" className="mt-title">
            Agendar é <Script>simples</Script>
          </h2>
          <p className="mt-text">Em poucos passos, você garante seu horário e cuida da sua beleza.</p>
          <Pill variant="outline-light" small calendar to="/agendar">
            Agendar meu horário
          </Pill>
        </Reveal>

        {/* A lista numerada já anuncia a ordem; o número grande é só visual */}
        <ol className="mt-how-steps">
          {STEPS.map((step, i) => (
            <li key={step.text} className="mt-how-step">
              <Reveal className="mt-how-step-inner" delay={120 + i * 110}>
                <span className="mt-how-icon">
                  <step.icon aria-hidden strokeWidth={1.5} />
                </span>
                <span className="mt-how-num" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="mt-how-text">{step.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>

      <Wave position="bottom" color="var(--cream-300)" />
    </section>
  );
}
