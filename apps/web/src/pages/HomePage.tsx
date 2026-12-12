import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { FeaturedOwnCarousel } from '../features/catalog/components/FeaturedOwnCarousel';
import { demoCatalogRepository } from '../services/catalog/demoCatalogRepository';
import './HomePage.css';

const QUICK_ACCESS = [
  { label: 'Diseñador', to: '/catalogo?classification=Dise%C3%B1ador' },
  { label: 'Árabes', to: '/catalogo?classification=%C3%81rabes' },
  { label: 'Nicho', to: '/catalogo/nicho' },
  { label: 'Decants', to: '/catalogo?format=decant' },
  { label: 'Alternativas económicas', to: '/catalogo?segment=Low%2FMid+Cost' },
];

function Arrow() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M2 12h19m-8-8 8 8-8 8" />
    </svg>
  );
}

function HeroImage() {
  const [imageUrl, setImageUrl] = useState<string | null>();

  useEffect(() => {
    let active = true;
    demoCatalogRepository.getById('demo-own-black-poison').then((item) => {
      const decant = item?.presentations.find((p) => p.format === 'decant' && p.sizeMl === 5);
      if (active) setImageUrl(decant?.imageUrl ?? null);
    }).catch(() => { if (active) setImageUrl(null); });
    return () => { active = false; };
  }, []);

  if (imageUrl === null) return null;

  return (
    <div className="home-hero__image">
      {imageUrl && (
        <img
          src={imageUrl}
          alt="Imagen de ejemplo de Black Poison de Huelepectacular junto a su decant de 5 ml"
          fetchPriority="high"
          onError={() => setImageUrl(null)}
        />
      )}
    </div>
  );
}

export function HomePage() {
  return (
    <div className="home-page">
      <p className="home-notice">Demo · Precios ficticios · Sin compra real</p>
      <Header />
      <main className="home-page__main">
        <section className="home-hero">
          <HeroImage />
          <div className="home-hero__content">
            <h1>Probá fragancias<br /> en decant.</h1>
            <p>Conocé el perfume en tu piel antes de elegir la botella.</p>
            <div className="home-hero__actions">
              <Link to="/catalogo?format=decant" className="home-hero__cta">Explorar decants <Arrow /></Link>
              <Link to="/catalogo" className="home-link">Ver catálogo</Link>
            </div>
          </div>
        </section>

        <section className="home-section home-section--featured">
          <div className="home-featured">
            <p>Línea propia</p>
            <h2>Perfumes Huelepectacular</h2>
            <Link to="/perfumes-huelepectacular" className="home-link">Ver línea propia <Arrow /></Link>
          </div>
          <FeaturedOwnCarousel />
        </section>

        <section className="home-section">
          <h2>Accesos rápidos</h2>
          <div className="home-quick">
            {QUICK_ACCESS.map((item) => (
              <Link key={item.label} to={item.to} className="home-link">
                {item.label} <Arrow />
              </Link>
            ))}
          </div>
        </section>

        <section className="home-note">
          <div>
            <h2>Demo comercial, sin compra real</h2>
            <p>Los precios son ficticios y la disponibilidad es ilustrativa.</p>
          </div>
          <Link to="/catalogo" className="home-link">Ir al catálogo <Arrow /></Link>
        </section>
      </main>
      <Footer />
    </div>
  );
}
