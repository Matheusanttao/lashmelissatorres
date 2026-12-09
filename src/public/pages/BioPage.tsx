import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, MapPin, Navigation } from 'lucide-react';
import { usePageTitle, useSiteContent } from '@/hooks/useSiteContent';
import { whatsappLink } from '@/lib/whatsapp';
import bioPhoto from '@/assets/melissa-bio.webp';
import { Swirls } from '../home/kit';
import '@/styles/bio.css';

/**
 * Dados da página de links (/bio). Altere aqui.
 * Nome e função vêm do painel (Conteúdo do site → Sobre mim).
 * Foto: src/assets/melissa-bio.webp (mostrada dentro de um arco).
 */
const BIO = {
  whatsapp: '31975313383',
  whatsappMessage: 'Olá! Gostaria de agendar um horário.',
  street: 'Rua Amazonas, 588',
  district: 'Senhora das Graças',
  city: 'Betim - MG',
  /** Botão "Carta de serviços": página de serviços do site (pode virar um link de PDF/imagem). */
  servicesTo: '/servicos',
};

const BAND_COLOR = '#f0d6cf';

const fullAddress = `${BIO.street} - ${BIO.district}, ${BIO.city}`;
const q = encodeURIComponent(fullAddress);
const MAP_EMBED = `https://maps.google.com/maps?q=${q}&z=16&hl=pt-BR&output=embed`;
const WAZE = `https://waze.com/ul?q=${q}&navigate=yes`;
const GOOGLE_MAPS = `https://www.google.com/maps/dir/?api=1&destination=${q}`;

/** Deixa a barra do navegador (celular) na cor da faixa do topo enquanto a página está aberta. */
function useThemeColor(color: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const previous = meta.content;
    meta.content = color;
    return () => {
      meta.content = previous;
    };
  }, [color]);
}

/**
 * Página de links para a bio do Instagram: foto, nome e três botões
 * (WhatsApp, endereço com mapa e carta de serviços). Fica fora do layout do
 * site, sem cabeçalho nem rodapé.
 */
export default function BioPage() {
  const { content } = useSiteContent();
  const [addressOpen, setAddressOpen] = useState(false);
  // O mapa só é carregado na primeira vez que o endereço é aberto.
  const [mapRequested, setMapRequested] = useState(false);
  usePageTitle('Links');
  useThemeColor(BAND_COLOR);

  const name = content.about.name.trim() || content.studioName.trim();
  const role = content.about.role.trim();

  function toggleAddress() {
    setAddressOpen((open) => !open);
    setMapRequested(true);
  }

  return (
    <main className="bio">
      <div className="bio-band" aria-hidden>
        <Swirls className="bio-swirls" />
      </div>

      <div className="bio-wrap">
        <figure className="bio-photo">
          <img
            src={bioPhoto}
            alt={role ? `${name}, ${role.toLocaleLowerCase('pt-BR')}` : name}
            width={735}
            height={950}
            decoding="async"
          />
        </figure>

        <h1 className="bio-name">{name}</h1>
        {role && <p className="bio-role">{role}</p>}

        <nav className="bio-links" aria-label="Links">
          <a className="bio-card bio-link" href={whatsappLink(BIO.whatsapp, BIO.whatsappMessage)} target="_blank" rel="noopener noreferrer">
            Agendar um horário
          </a>

          <div className={['bio-card', addressOpen && 'is-open'].filter(Boolean).join(' ')}>
            <button
              type="button"
              className="bio-link"
              aria-expanded={addressOpen}
              aria-controls="bio-endereco"
              onClick={toggleAddress}
            >
              Endereço
              <ChevronDown className="bio-chevron" aria-hidden />
            </button>
            <div id="bio-endereco" className="bio-panel" role="region" aria-label="Endereço">
              <div className="bio-panel-inner">
                <p className="bio-address">
                  <MapPin aria-hidden />
                  <span>
                    {BIO.street}
                    <br />
                    {BIO.district}, {BIO.city}
                  </span>
                </p>
                <div className="bio-map">
                  {mapRequested && (
                    <iframe
                      title={`Mapa: ${fullAddress}`}
                      src={MAP_EMBED}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  )}
                </div>
                <div className="bio-map-actions">
                  <a className="bio-map-btn" href={WAZE} target="_blank" rel="noopener noreferrer">
                    <Navigation aria-hidden /> Abrir no Waze
                  </a>
                  <a className="bio-map-btn" href={GOOGLE_MAPS} target="_blank" rel="noopener noreferrer">
                    <MapPin aria-hidden /> Google Maps
                  </a>
                </div>
              </div>
            </div>
          </div>

          <Link className="bio-card bio-link" to={BIO.servicesTo}>
            Carta de serviços
          </Link>
        </nav>
      </div>
    </main>
  );
}
