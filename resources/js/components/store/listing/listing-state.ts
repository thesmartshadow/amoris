// The listing's URL is its state (P05): filters → query string and back. Defaults are left out
// so the shared link stays short and the canonical form stays the bare path.
import type { ListingFilters, ListingSort } from '@/types/store';

export type ListingQuery = Record<string, string>;

export function toQuery(
    filters: ListingFilters,
    defaultSort: ListingSort,
): ListingQuery {
    const query: ListingQuery = {};

    if (filters.q !== '') {
        query.q = filters.q;
    }
    if (filters.sort !== defaultSort) {
        query.sort = filters.sort;
    }
    if (filters.gender) {
        query.gender = filters.gender;
    }
    if (filters.category) {
        query.category = filters.category;
    }
    if (filters.brands.length > 0) {
        query.brand = filters.brands.join(',');
    }
    if (filters.min !== null) {
        query.min = String(filters.min);
    }
    if (filters.max !== null) {
        query.max = String(filters.max);
    }
    if (filters.sizes.length > 0) {
        query.size = filters.sizes.join(',');
    }
    if (filters.inStock) {
        query.stock = '1';
    }

    return query;
}

/** How many narrowing filters are on (the filter button's badge). */
export function activeCount(filters: ListingFilters): number {
    return (
        (filters.gender ? 1 : 0) +
        (filters.category ? 1 : 0) +
        filters.brands.length +
        (filters.min !== null || filters.max !== null ? 1 : 0) +
        filters.sizes.length +
        (filters.inStock ? 1 : 0)
    );
}

export function cleared(filters: ListingFilters): ListingFilters {
    return {
        ...filters,
        gender: null,
        category: null,
        brands: [],
        min: null,
        max: null,
        sizes: [],
        inStock: false,
    };
}

/** Prices typed with Arabic-Indic digits or separators still count. */
export function parseAmount(value: string): number | null {
    const latin = value
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[^\d]/g, '');

    return latin === '' ? null : Math.min(Number(latin), 999_999_999_999);
}
