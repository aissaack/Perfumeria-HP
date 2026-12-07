import type { FragranceWithPresentations } from '../../types/catalog';
import { demoCatalogRepository } from './demoCatalogRepository';

export type SearchSection = 'own' | 'general' | 'niche';
export const sectionLabels: Record<SearchSection, string> = { own: 'Perfumes Huelepectacular', general: 'Catálogo', niche: 'Perfumes de Nicho' };
export const sectionPaths: Record<SearchSection, string> = { own: '/perfumes-huelepectacular', general: '/catalogo', niche: '/catalogo/nicho' };
export function getSearchSection(item: FragranceWithPresentations): SearchSection {
  return item.section === 'own' ? 'own' : item.segments?.includes('Nicho') ? 'niche' : 'general';
}
export function normalizeSearch(value: string) { return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
export interface SearchSuggestion { kind: 'brand' | 'fragrance'; id: string; name: string; brand?: string; section: SearchSection }
export function getSearchSuggestions(items: FragranceWithPresentations[], query: string): SearchSuggestion[] {
  const normalized = normalizeSearch(query.trim());
  const matches = new Map<string, SearchSuggestion>();
  for (const item of items) {
    const section = getSearchSection(item);
    if (normalizeSearch(item.brand.name).includes(normalized)) matches.set(`brand:${section}:${item.brand.id}`, { kind: 'brand', id: item.brand.id, name: item.brand.name, section });
    if (normalizeSearch(item.name).includes(normalized)) matches.set(`fragrance:${item.id}`, { kind: 'fragrance', id: item.id, name: item.name, brand: item.brand.name, section });
  }
  return [...matches.values()].sort((a, b) => Number(normalizeSearch(b.name) === normalized) - Number(normalizeSearch(a.name) === normalized) || a.name.localeCompare(b.name, 'es')).slice(0, 8);
}
export async function searchCatalog(query: string) {
  if (!query.trim()) return [];
  return demoCatalogRepository.list({ query });
}
