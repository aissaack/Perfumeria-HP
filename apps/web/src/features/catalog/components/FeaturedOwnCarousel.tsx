import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { demoCatalogRepository } from '../../../services/catalog/demoCatalogRepository';
import type { FragranceWithPresentations, ProductPresentation } from '../../../types/catalog';
import { formatArs } from '../../../utils/formatCurrency';

const FEATURED_IDS = ['demo-own-black-poison-twist', 'demo-own-black-poison', 'demo-own-in-your-prime', 'demo-own-you-are-mine'];

function FeaturedCard({ item, presentation }: { item: FragranceWithPresentations; presentation: ProductPresentation }) {
  const [failedImage, setFailedImage] = useState(false);
  const format = presentation.format === 'bottle' ? 'Botella completa' : presentation.format === 'decant' ? 'Decant' : 'Presentación';
  return <article className="featured-carousel__card">
    <Link to={`/perfumes-huelepectacular/producto/${encodeURIComponent(presentation.id)}`}>
      <div className="featured-carousel__image">
        {presentation.imageUrl && !failedImage ? <img src={presentation.imageUrl} alt="" onError={() => setFailedImage(true)} /> : <span>Imagen pendiente</span>}
      </div>
      <div className="featured-carousel__content">
        <span>{presentation.imageUrl && !failedImage ? 'Imagen de ejemplo · Demo' : 'Datos de demostración'}</span>
        <h3>{item.name}</h3>
        <p>{format}{presentation.sizeMl !== null ? ` · ${presentation.sizeMl} ml` : ''}</p>
        {presentation.priceArs === null ? <p>Precio pendiente de confirmación</p> : <p>Precio ficticio · <strong>{formatArs(presentation.priceArs)}</strong></p>}
      </div>
    </Link>
  </article>;
}

export function FeaturedOwnCarousel() {
  const [items, setItems] = useState<FragranceWithPresentations[] | null>(null);
  const [error, setError] = useState(false);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const [progress, setProgress] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    demoCatalogRepository.list({ section: 'own' }).then((results) => {
      if (active) setItems(FEATURED_IDS.flatMap((id) => results.filter((item) => item.id === id)));
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const update = () => {
      const max = Math.max(0, element.scrollWidth - element.clientWidth);
      setEdges({ previous: element.scrollLeft > 1, next: element.scrollLeft < max - 1 });
      setProgress(max ? Math.min(100, Math.max(0, element.scrollLeft / max * 100)) : 0);
    };
    const observer = new ResizeObserver(update);
    observer.observe(element);
    Array.from(element.children).forEach((child) => observer.observe(child));
    element.addEventListener('scroll', update, { passive: true });
    update();
    return () => { observer.disconnect(); element.removeEventListener('scroll', update); };
  }, [items]);
  if (error) return <p role="alert">No pudimos cargar la selección de demostración. Podés visitar la línea propia.</p>;
  if (!items) return <p role="status">Cargando selección de demostración...</p>;
  const available = items.flatMap((item) => {
    const presentation = item.presentations.find((entry) => entry.format === 'bottle') ?? item.presentations[0];
    return presentation ? [{ item, presentation }] : [];
  });
  if (!available.length) return null;
  function move(direction: number) {
    const element = track.current;
    const card = element?.querySelector<HTMLElement>('.featured-carousel__card');
    if (!element || !card) return;
    const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: reduced ? 'instant' : 'smooth' });
  }
  const canScroll = edges.previous || edges.next;

  return (
    <div className="featured-carousel" role="region" aria-label="Selección de demostración de Perfumes Huelepectacular" aria-roledescription="carrusel">
      <div className="featured-carousel__header"><h3>Selección de demostración</h3></div>
      <div id="featured-own-track" className="featured-carousel__track" ref={track} tabIndex={canScroll ? 0 : undefined} aria-label="Perfumes seleccionados">
        {available.map(({ item, presentation }) => <FeaturedCard key={item.id} item={item} presentation={presentation} />)}
      </div>
      {canScroll && (
        <div className="featured-carousel__controls">
          <input
            className="featured-carousel__progress"
            type="range"
            min="0"
            max="100"
            step="1"
            value={progress}
            aria-label="Desplazamiento de perfumes"
            aria-controls="featured-own-track"
            onChange={(event) => {
              const element = track.current;
              if (element) element.scrollLeft = (element.scrollWidth - element.clientWidth) * Number(event.target.value) / 100;
            }}
          />
          <button type="button" aria-label="Ver perfumes anteriores" aria-controls="featured-own-track" aria-disabled={!edges.previous} onClick={() => { if (edges.previous) move(-1); }}>←</button>
          <button type="button" aria-label="Ver perfumes siguientes" aria-controls="featured-own-track" aria-disabled={!edges.next} onClick={() => { if (edges.next) move(1); }}>→</button>
        </div>
      )}
    </div>
  );
}
