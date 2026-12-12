import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { getSearchSuggestions, searchCatalog, sectionLabels, sectionPaths } from '../services/catalog/searchCatalog';
import type { SearchSuggestion } from '../services/catalog/searchCatalog';
import './Header.css';
import '../styles/theme-editorial.css';

interface HeaderProps {
  demoLabel?: string;
}

export function Header({ demoLabel = 'Datos de demostración' }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const appliedQuery = new URLSearchParams(location.search).get('q') ?? '';
  const draftKey = JSON.stringify([location.pathname, appliedQuery]);
  const [draftState, setDraftState] = useState({ key: draftKey, value: appliedQuery });
  const draft = draftState.key === draftKey ? draftState.value : appliedQuery;
  function setDraft(value: string) { setDraftState({ key: draftKey, value }); }
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const query = draft.trim();
    if (!query) return;
    const timer = window.setTimeout(() => {
      searchCatalog(query).then((items) => {
        if (!active) return;
        setSuggestions(getSearchSuggestions(items, query));
        setSearchedQuery(query);
      }).catch(() => { if (active) setSuggestions([]); });
    }, 150);
    return () => { active = false; window.clearTimeout(timer); };
  }, [draft]);
  function selectSuggestion(suggestion: SearchSuggestion) {
    setSuggestionsOpen(false);
    const params = new URLSearchParams({ q: suggestion.name });
    if (suggestion.kind === 'fragrance') params.set('fragrance', suggestion.id);
    navigate({ pathname: sectionPaths[suggestion.section], search: '?' + params.toString() });
  }

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const update = () => document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
    const observer = new ResizeObserver(update);
    observer.observe(header);
    update();
    return () => { observer.disconnect(); document.documentElement.style.removeProperty('--header-height'); };
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = draft.trim();
    setSuggestionsOpen(false);
    navigate({ pathname: '/buscar', search: query ? '?' + new URLSearchParams({ q: query }).toString() : '' });
  }

  function handleMenuKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }
  }

  return (
    <header ref={headerRef} className="hp-header" onKeyDown={handleMenuKey}>
      <div className="hp-header__container">
        <NavLink to="/" className="hp-header__brand-link" aria-label="Ir al inicio de Huelepectacular">
          <span className="hp-header__title">Huelepectacular</span>
          <span className="hp-header__mobile-demo">Demo</span>
        </NavLink>
        <button ref={menuButtonRef} type="button" className="hp-header__menu-button" aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? 'Cerrar menú' : 'Menú'}</button>
        <nav id="main-navigation" className={`hp-header__nav${menuOpen ? ' hp-header__nav--open' : ''}`} aria-label="Navegación principal">
          <NavLink to="/" onClick={() => setMenuOpen(false)} className={({ isActive }) => `hp-header__nav-link ${isActive ? 'is-active' : ''}`} end>Inicio</NavLink>
          <NavLink to="/perfumes-huelepectacular" onClick={() => setMenuOpen(false)} className={({ isActive }) => `hp-header__nav-link hp-header__nav-link--highlight ${isActive ? 'is-active' : ''}`}>Perfumes Huelepectacular</NavLink>
          <NavLink end to="/catalogo" onClick={() => setMenuOpen(false)} className={({ isActive }) => `hp-header__nav-link ${isActive ? 'is-active' : ''}`}>Catálogo</NavLink>
          <NavLink to="/catalogo/nicho" onClick={() => setMenuOpen(false)} className={({ isActive }) => `hp-header__nav-link ${isActive ? 'is-active' : ''}`}>Perfumes de Nicho</NavLink>
        </nav>
        <form className="hp-header__search" role="search" onSubmit={submitSearch} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSuggestionsOpen(false); }}>
          <label className="hp-header__sr-only" htmlFor="header-search">Buscar productos</label>
          <svg className="hp-header__search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></svg>
          <input id="header-search" type="search" placeholder="Buscar perfumes o marcas…" value={draft} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={suggestionsOpen && !!draft.trim() && suggestions.length > 0} aria-controls="search-suggestions" aria-activedescendant={suggestionsOpen && activeSuggestion >= 0 ? `search-option-${activeSuggestion}` : undefined} onFocus={() => setSuggestionsOpen(true)} onChange={(event) => { setDraft(event.target.value); setSuggestions([]); setSearchedQuery(null); setSuggestionsOpen(true); setActiveSuggestion(-1); }} onKeyDown={(event) => { if (event.key === 'Escape') { setSuggestionsOpen(false); setActiveSuggestion(-1); } else if (event.key === 'ArrowDown' && suggestions.length) { event.preventDefault(); setSuggestionsOpen(true); setActiveSuggestion((index) => (index + 1) % suggestions.length); } else if (event.key === 'ArrowUp' && suggestions.length) { event.preventDefault(); setSuggestionsOpen(true); setActiveSuggestion((index) => (index - 1 + suggestions.length) % suggestions.length); } else if (event.key === 'Enter' && suggestionsOpen && activeSuggestion >= 0 && suggestions[activeSuggestion]) { event.preventDefault(); selectSuggestion(suggestions[activeSuggestion]); } }} />
          {suggestionsOpen && draft.trim() && suggestions.length > 0 && <ul id="search-suggestions" className="hp-header__suggestions" role="listbox">{suggestions.map((suggestion, index) => <li key={suggestion.kind + ':' + suggestion.section + ':' + suggestion.id} id={`search-option-${index}`} role="option" aria-selected={index === activeSuggestion} onMouseDown={(event) => event.preventDefault()} onClick={() => selectSuggestion(suggestion)}>{suggestion.name} <span>{suggestion.kind === 'brand' ? 'Marca' : `Perfume · ${suggestion.brand}`} · {sectionLabels[suggestion.section]}</span></li>)}</ul>}
          {suggestionsOpen && draft.trim() && suggestions.length === 0 && searchedQuery === draft.trim() && <div className="hp-header__suggestions hp-header__search-hint" role="status">Sin sugerencias. Presioná Enter para buscar.</div>}
        </form>
        <div className="hp-header__demo" aria-label={demoLabel}><span className="hp-header__demo-badge">Demo · {demoLabel}</span></div>
      </div>
    </header>
  );
}

export function EditorialHeader() {
  return (
    <>
      <p className="editorial-notice">Demo · Precios ficticios · Sin compra real</p>
      <Header />
    </>
  );
}
