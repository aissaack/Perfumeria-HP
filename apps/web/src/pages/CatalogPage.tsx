import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { EditorialHeader } from '../components/Header';
import { Footer } from '../components/Footer';
import { OwnPresentationCard } from '../features/catalog/components/OwnPresentationCard';
import { demoCatalogRepository } from '../services/catalog/demoCatalogRepository';
import { getSearchSection } from '../services/catalog/searchCatalog';
import type { CatalogFilters, FragranceWithPresentations } from '../types/catalog';
import { DEFAULT_FILTERS, FRAGRANCE_CATEGORY_LABELS } from '../types/catalog';
import './CatalogPage.css';

const FORMAT_OPTIONS = [
  { value: 'all', label: 'Todos', tab: 'Todos los productos' },
  { value: 'bottle', label: 'Botella completa', tab: 'Perfumes completos' },
  { value: 'decant', label: 'Decant', tab: 'Decants' },
] as const;

type Filters = Omit<CatalogFilters, 'section'>;

const GENDER_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'masculine', label: FRAGRANCE_CATEGORY_LABELS.masculine },
  { value: 'feminine', label: FRAGRANCE_CATEGORY_LABELS.feminine },
  { value: 'unisex', label: FRAGRANCE_CATEGORY_LABELS.unisex },
] as const;

function FilterSelect({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="catalog-page__field">
      <span className="catalog-page__field-label">{label}</span>
      <select className="catalog-page__select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

const CLASSIFICATION_ORDER = ['Diseñador', 'Árabes', 'Nacionales'];
const SEGMENT_ORDER = ['Varios', 'Low/Mid Cost', 'Inspiraciones/Dupes'];

function buildFilterParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.classification) params.set('classification', filters.classification);
  if (filters.segment) params.set('segment', filters.segment);
  if (filters.sizeMl !== null) params.set('size', String(filters.sizeMl));
  if (filters.offer) params.set('offer', '1');
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (filters.brandId) params.set('brand', filters.brandId);
  if (filters.category !== 'all') params.set('category', filters.category);
  if (filters.format !== 'all') params.set('format', filters.format);
  return params;
}

interface CatalogPageProps {
  section?: 'own' | 'general';
  title?: string;
  niche?: boolean;
}

export function CatalogPage({ section = 'general', title, niche = false }: CatalogPageProps = {}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const activeFiltersRef = useRef<HTMLDivElement>(null);
  const currentFormatRef = useRef<HTMLButtonElement>(null);
  const pendingFocusIndex = useRef<number | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const fragranceId = searchParams.get('fragrance');
  const location = useLocation();
  const restoredLocation = useRef<string | null>(null);
  const filters = useMemo<Filters>(() => {
    const query = searchParams.get('q') || '';
    const brandId = searchParams.get('brand');
    const category = searchParams.get('category');
    const format = searchParams.get('format');
    const classification = searchParams.get('classification');
    const segment = searchParams.get('segment');
    const legacyVarios = classification === 'Varios' && (!segment || segment === 'Varios');
    return {
      ...DEFAULT_FILTERS,
      query,
      classification: section === 'general' && !niche && !legacyVarios ? classification : null,
      segment: section === 'general' && !niche ? (legacyVarios ? 'Varios' : segment) : null,
      sizeMl: section === 'general' && Number(searchParams.get('size')) > 0 ? Number(searchParams.get('size')) : null,
      offer: section === 'general' && searchParams.get('offer') === '1',
      brandId: section === 'general' && brandId && brandId.trim() ? brandId : null,
      category: category === 'masculine' || category === 'feminine' || category === 'unisex' ? category : 'all',
      format: format === 'bottle' || format === 'decant' || format === 'all' ? format : 'all',
    };
  }, [searchParams, section, niche]);
  function updateFilters(changes: Partial<Filters>) {
    const params = buildFilterParams({ ...filters, ...changes });
    if (fragranceId && changes.query === undefined) params.set('fragrance', fragranceId);
    setSearchParams(params);
  }

  const [options, setOptions] = useState<FragranceWithPresentations[]>([]);
  useEffect(() => {
    let active = true;
    demoCatalogRepository.list({ section }).then((results) => { if (active) setOptions(results.filter((item) => getSearchSection(item) === (section === 'own' ? 'own' : niche ? 'niche' : 'general'))); }).catch(() => { if (active) setOptions([]); });
    return () => { active = false; };
  }, [section, niche]);
  const brands = Array.from(new Map(options.map((item) => [item.brand.id, item.brand])).values());
  const availableClassifications = new Set(options.flatMap((item) => item.classifications ?? []));
  const availableSegments = new Set(options.flatMap((item) => item.segments ?? []));
  const classifications = CLASSIFICATION_ORDER.filter((value) => availableClassifications.has(value));
  const segments = SEGMENT_ORDER.filter((value) => availableSegments.has(value));
  const sizes = [...new Set(options.flatMap((item) => item.presentations.flatMap((presentation) => presentation.sizeMl === null ? [] : [presentation.sizeMl])))].sort((a, b) => a - b);
  const [items, setItems] = useState<FragranceWithPresentations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadedSection, setLoadedSection] = useState<CatalogPageProps['section']>();
  const isLoading = loading || loadedSection !== section;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const results = await demoCatalogRepository.list({ ...filters, section });
        if (!cancelled) {
          setItems(results.filter((item) => (!fragranceId || item.id === fragranceId) && getSearchSection(item) === (section === 'own' ? 'own' : niche ? 'niche' : 'general')));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar el catálogo');
        }
      } finally {
        if (!cancelled) {
          setLoadedSection(section);
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [filters, section, niche, fragranceId]);

  useEffect(() => {
    const scrollY: unknown = location.state?.ownCatalogScrollY;
    if (section !== 'own' || isLoading || error || restoredLocation.current === location.key || typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0) return;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollY, behavior: 'instant' });
      restoredLocation.current = location.key;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [section, isLoading, error, items, location.key, location.state]);

  const own = section === 'own';
  const cards = items.flatMap((item) => item.presentations
    .filter((presentation) =>
      (filters.format === 'all' || presentation.format === filters.format) &&
      (filters.sizeMl === null || presentation.sizeMl === filters.sizeMl))
    .map((presentation) => ({ item, presentation })));

  const active: { key: keyof Filters; label: string }[] = [];
  if (filters.query.trim() || fragranceId) {
    const name = filters.query.trim() || options.find((item) => item.id === fragranceId)?.name || 'Perfume seleccionado';
    active.push({ key: 'query', label: name });
  }
  if (filters.brandId) active.push({ key: 'brandId', label: brands.find((brand) => brand.id === filters.brandId)?.name ?? 'Marca desconocida' });
  if (filters.classification) active.push({ key: 'classification', label: filters.classification });
  if (filters.segment) active.push({ key: 'segment', label: filters.segment });
  if (filters.sizeMl !== null) active.push({ key: 'sizeMl', label: `${filters.sizeMl} ml` });
  if (filters.category !== 'all') active.push({ key: 'category', label: FRAGRANCE_CATEGORY_LABELS[filters.category] });
  if (filters.format !== 'all') active.push({ key: 'format', label: filters.format === 'bottle' ? 'Botella completa' : 'Decant' });
  if (filters.offer) active.push({ key: 'offer', label: 'Ofertas de demostración' });

  const activeFilterCount = own ? active.filter(({ key }) => key !== 'query').length : active.length;

  function closeFilters() {
    setFiltersOpen(false);
    filterButtonRef.current?.focus();
  }

  useEffect(() => {
    const index = pendingFocusIndex.current;
    if (index === null) return;
    pendingFocusIndex.current = null;
    const remaining = activeFiltersRef.current?.querySelectorAll('button');
    (remaining?.[index] ?? currentFormatRef.current)?.focus();
  }, [searchParams]);

  function clearFilters(key?: keyof Filters) {
    if (!own) pendingFocusIndex.current = active.findIndex((filter) => filter.key === key);
    updateFilters(key ? { [key]: DEFAULT_FILTERS[key] } : DEFAULT_FILTERS);
  }

  const pageTitle = title || (niche ? 'Perfumes de Nicho' : own ? 'Perfumes Huelepectacular' : 'Catálogo');
  const theme = own ? 'own' : niche ? 'niche' : 'general';
  const returnSearch = searchParams.size ? `?${searchParams}` : '';
  const clearButton = <button type="button" className="catalog-page__reset" onClick={() => clearFilters()}>Limpiar filtros</button>;

  return (
    <div className={`catalog-page editorial-page catalog-page--${theme}`}>
      <EditorialHeader />
      <main className="catalog-page__main">
        <section className="catalog-page__intro">
          {niche && <Link className="catalog-page__back" to="/catalogo">← Volver al catálogo general</Link>}
          <h1 className="catalog-page__title">{pageTitle}</h1>
          {own ? (
            <p className="catalog-page__description">Explorá la línea propia en botellas y decants.</p>
          ) : (
            <>
              <span className="catalog-page__count" role="status">
                {!isLoading && !error && `${cards.length} ${cards.length === 1 ? 'presentación' : 'presentaciones'}`}
              </span>
              <div className="catalog-page__quick">
                <div className="catalog-page__formats" role="group" aria-label="Explorar por formato">
                  {FORMAT_OPTIONS.map(({ value, tab }) => (
                    <button key={value} type="button" aria-pressed={filters.format === value}
                      ref={filters.format === value ? currentFormatRef : undefined}
                      onClick={() => updateFilters({ format: value })}>
                      {tab}
                    </button>
                  ))}
                </div>
                <label className="catalog-page__offer">
                  <input type="checkbox" checked={filters.offer} onChange={(event) => updateFilters({ offer: event.target.checked })} />
                  Ofertas de demostración
                </label>
              </div>
            </>
          )}
        </section>

        <div className="catalog-page__layout">
          <section className="catalog-page__filters" aria-label="Filtros del catálogo" onKeyDown={(event) => {
            if (event.key === 'Escape' && filtersOpen) {
              event.stopPropagation();
              closeFilters();
            }
          }}>
            <h2 className="catalog-page__filters-title">Filtros</h2>
            <button ref={filterButtonRef} type="button" className="catalog-page__filters-toggle" aria-expanded={filtersOpen}
              aria-controls="catalog-filters-panel" onClick={() => setFiltersOpen((open) => !open)}>
              <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M1 5h5m4 0h13M1 12h13m4 0h5M1 19h7m4 0h11" />
                <circle cx="8" cy="5" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="10" cy="19" r="2" />
              </svg>
              Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
            <div id="catalog-filters-panel" className={`catalog-page__filters-panel${filtersOpen ? ' catalog-page__filters-panel--open' : ''}`}>
              <div className="catalog-page__filter-row">
                {!own && (
                  <>
                    <FilterSelect label="Marca" value={filters.brandId ?? ''}
                      options={[{ value: '', label: 'Todas' }, ...brands.map(({ id, name }) => ({ value: id, label: name }))]}
                      onChange={(value) => updateFilters({ brandId: value || null })} />
                    {!niche && (
                      <>
                        <FilterSelect label="Clasificación comercial" value={filters.classification ?? ''}
                          options={[{ value: '', label: 'Todas' }, ...classifications.map((value) => ({ value, label: value }))]}
                          onChange={(value) => updateFilters({ classification: value || null })} />
                        <FilterSelect label="Segmento" value={filters.segment ?? ''}
                          options={[{ value: '', label: 'Todos' }, ...segments.map((value) => ({ value, label: value }))]}
                          onChange={(value) => updateFilters({ segment: value || null })} />
                      </>
                    )}
                    <FilterSelect label="Tamaño" value={filters.sizeMl?.toString() ?? ''}
                      options={[{ value: '', label: 'Todos' }, ...sizes.map((size) => ({ value: String(size), label: `${size} ml` }))]}
                      onChange={(value) => updateFilters({ sizeMl: value ? Number(value) : null })} />
                  </>
                )}
                <FilterSelect label="Género" value={filters.category} options={GENDER_OPTIONS}
                  onChange={(value) => updateFilters({ category: value as Filters['category'] })} />
                {own && <FilterSelect label="Formato" value={filters.format} options={FORMAT_OPTIONS}
                  onChange={(value) => updateFilters({ format: value as Filters['format'] })} />}
              </div>
              {own && active.length > 0 && <div className="catalog-page__actions">{clearButton}</div>}
              <button type="button" className="catalog-page__filters-close" onClick={closeFilters}>Cerrar filtros</button>
            </div>
          </section>

          <section className="catalog-page__results" aria-label="Resultados">
            {!own && active.length > 0 && (
              <div ref={activeFiltersRef} className="catalog-page__active" role="group" aria-label="Filtros activos">
                {active.map(({ key, label }) => (
                  <button key={key} type="button" aria-label={`Quitar filtro ${label}`} onClick={() => clearFilters(key)}>
                    <span>{label}</span><span aria-hidden="true">×</span>
                  </button>
                ))}
                {clearButton}
              </div>
            )}
            {isLoading && <p className="catalog-page__status" role="status">Cargando catálogo de demostración...</p>}
            {!isLoading && error && (
              <p className="catalog-page__status catalog-page__status--error" role="alert">Error: {error}</p>
            )}
            {!isLoading && !error && cards.length === 0 && (
              <div className="catalog-page__status" role="status">
                <p>{filters.offer ? 'No hay ofertas de demostración para esta selección.' : 'No se encontraron productos con los filtros aplicados.'}</p>
                {own && active.length > 0 && clearButton}
              </div>
            )}
            {!isLoading && !error && cards.length > 0 && (
              <div className="catalog-page__grid" aria-live={own ? 'polite' : undefined}>
                {cards.map(({ item, presentation }) => (
                  <OwnPresentationCard key={presentation.id} item={item} presentation={presentation}
                    section={section} niche={niche} returnSearch={returnSearch} />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
