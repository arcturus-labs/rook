// Fictional, deterministic catalog used by the read-only query tool.
export interface CatalogItem {
  id: string;
  name: string;
  category: string;
}

export const CATALOG: CatalogItem[] = [
  { id: 'q-001', name: 'Quokka', category: 'marsupial' },
  { id: 'q-002', name: 'Quetzal', category: 'bird' },
  { id: 'q-003', name: 'Quoll', category: 'marsupial' },
  { id: 'q-004', name: 'Quahog', category: 'mollusk' },
  { id: 'q-005', name: 'Quince', category: 'fruit' },
];

export function queryCatalog(query: string, limit?: number): CatalogItem[] {
  const q = query.trim().toLowerCase();
  const matches = CATALOG.filter(
    item => !q || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q),
  );
  const capped = typeof limit === 'number' && Number.isFinite(limit) && limit >= 0 ? limit : matches.length;
  return matches.slice(0, capped);
}
