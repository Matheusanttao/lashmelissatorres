import { Hero } from '../home/Hero';
import { Services } from '../home/Services';
import { About } from '../home/About';
import { How } from '../home/How';
import { Space } from '../home/Space';
import { Gallery } from '../home/Gallery';
import { Testimonials } from '../home/Testimonials';
import { Contact } from '../home/Contact';

/**
 * Página inicial no visual vinho e rosé. A ordem segue o print de referência
 * (capa, serviços, sobre, como funciona, espaço, depoimentos); a galeria e o
 * contato foram mantidos a pedido da cliente.
 */
export default function HomePage() {
  return (
    <div className="mt-home">
      <Hero />
      <Services />
      <About />
      <How />
      <Space />
      <Gallery />
      <Testimonials />
      <Contact />
    </div>
  );
}
