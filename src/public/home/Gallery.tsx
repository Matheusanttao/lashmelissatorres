import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePublicGallery } from '@/hooks/usePublicData';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Skeleton } from '@/components/ui/Feedback';
import { DemoGallery, GalleryGrid } from '../GalleryView';
import { Reveal } from '../parts';
import { Eyebrow, Script, Swirls } from './kit';

/** Quantidade de fotos do mosaico: uma grande e quatro menores. */
const PREVIEW_COUNT = 5;

/**
 * Prévia da galeria ("Olhares que encantam"). Não está no print: segue o
 * mesmo visual (creme, título com cursiva, cartões arredondados).
 * Reaproveita a grade e a foto ampliada da página da galeria.
 */
export function Gallery() {
  const { data, isLoading } = usePublicGallery();
  const items = data?.items ?? [];
  // Destaques primeiro; se forem menos de cinco, completa com as demais fotos.
  const featured = items.filter((i) => i.featured);
  const list = [...featured, ...items.filter((i) => !i.featured)].slice(0, PREVIEW_COUNT);

  // Site no ar sem fotos publicadas: a seção sai, em vez de mostrar quadros de exemplo.
  if (isSupabaseConfigured && !isLoading && !list.length) return null;

  return (
    <section data-section="gallery" className="mt-section mt-light mt-gallery" aria-labelledby="mt-gallery-title">
      <Swirls className="mt-gallery-swirls" />
      <div className="container">
        <Reveal className="mt-gallery-head">
          <div className="mt-gallery-heading">
            <Eyebrow>Trabalhos realizados</Eyebrow>
            <h2 id="mt-gallery-title" className="mt-title">
              Olhares que <Script>encantam</Script>
            </h2>
          </div>
          <div className="mt-gallery-aside">
            <p className="mt-text">Alguns resultados de clientes que autorizaram o{' '}uso das imagens.</p>
            <Link to="/galeria" className="mt-gallery-link">
              Ver galeria completa <ArrowRight aria-hidden />
            </Link>
          </div>
        </Reveal>

        <div className="mt-gallery-body">
          {isLoading ? (
            <>
              <p className="sr-only" role="status">Carregando fotos…</p>
              <div className="gallery-grid preview" aria-hidden>
                {Array.from({ length: PREVIEW_COUNT }, (_, i) => (
                  <Skeleton key={i} h="100%" r={22} />
                ))}
              </div>
            </>
          ) : list.length ? (
            <GalleryGrid items={list} categories={data?.categories ?? []} preview />
          ) : (
            // Modo demonstração: quadros ilustrativos com o selo "Exemplo".
            <DemoGallery count={PREVIEW_COUNT} preview />
          )}
        </div>
      </div>
    </section>
  );
}
