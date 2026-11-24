// Storefront payloads (app/Domain/Storefront). Prices are integer IQD computed on the server.
export type Gender = 'men' | 'women' | 'unisex';

export type CardSize = {
    ml: number;
    price: number;
    compareAt: number | null;
    inStock: boolean;
};

export type StoreCard = {
    id: number;
    slug: string;
    name: string;
    brand: string;
    house: boolean;
    gender: Gender;
    concentration: string;
    sizes: CardSize[];
    inStock: boolean;
    href: string;
    image: { src: string; srcset: string } | null;
};

type Texts = { id: number; title: string; subtitle: string | null };

export type HeroSection = {
    id: number;
    type: 'hero';
    variant: 'night' | 'two_boxes';
    intro: 'full' | 'short' | 'off';
};

export type ProductSection = Texts & {
    type:
        | 'bestsellers'
        | 'exclusive'
        | 'new_arrivals'
        | 'offers'
        | 'custom_products';
    products: StoreCard[];
};

export type StoryNotes = {
    product: StoreCard;
    top: string[];
    heart: string[];
    base: string[];
};

export type StorySection = Texts & {
    type: 'night_story';
    chapters: ('shoulder' | 'base' | 'notes')[];
    notes: { men: StoryNotes | null; women: StoryNotes | null };
};

export type CollectionSection = Texts & {
    type: 'night_collection';
    products: StoreCard[];
};

export type LinkListSection = Texts & {
    type: 'categories' | 'brands';
    items: { label: string; href: string; gender?: Gender | null }[];
};

export type HomeSection =
    | HeroSection
    | ProductSection
    | StorySection
    | CollectionSection
    | LinkListSection;

export type Banner = {
    id: number;
    title: string | null;
    subtitle: string | null;
    ctaLabel: string | null;
    ctaUrl: string | null;
    desktop: { src: string; srcset: string };
    mobile: { src: string; srcset: string } | null;
};

export type Shell = {
    store: {
        name: string | null;
        phones: string[];
        address: string | null;
        mapUrl: string | null;
        socials: Record<string, string>;
        openingHours: string | null;
    };
    display: { digits: 'latin' | 'arabic_indic'; currency: string };
    experience: {
        enable3d: boolean;
        enableIntro: boolean;
        motionLevel: 'full' | 'reduced';
    };
    announcement: {
        text: string;
        link: string | null;
        color: 'navy' | 'wine' | 'ivory';
    } | null;
    /** meta description fallback (seo.default_description) */
    description: string;
    /** P09: the owner's fallback title, the share image (absolute URL), the store's name, the default language */
    seo: {
        title: string | null;
        image: string;
        siteName: string;
        defaultLocale: 'ar' | 'en';
    };
    policies: string[];
};

// ── P05 catalog ────────────────────────────────────────────────────────────────

export type ListingSort =
    | 'featured'
    | 'newest'
    | 'price_asc'
    | 'price_desc'
    | 'bestsellers'
    | 'relevance';

export type ListingFilters = {
    sort: ListingSort;
    gender: Gender | null;
    category: string | null;
    brands: string[];
    min: number | null;
    max: number | null;
    sizes: number[];
    inStock: boolean;
    q: string;
};

export type ListingFacets = {
    genders: Gender[];
    brands: { slug: string; name: string; house: boolean; count: number }[];
    categories: { slug: string; name: string }[];
    sizes: number[];
    price: { min: number; max: number } | null;
};

export type ListingSeo = {
    canonical: string;
    robots: string | null;
    prev: string | null;
    next: string | null;
};

/** Inertia scroll prop (a Laravel paginator; "load more" merges `data`). */
export type ProductPage = {
    data: StoreCard[];
    current_page: number;
    last_page: number;
    next_page_url: string | null;
    prev_page_url: string | null;
};

export type Listing = {
    kind: 'all' | 'gender' | 'brand' | 'category' | 'offers' | 'search';
    title: string;
    /** P09: the page's own meta description (brand and category pages) */
    description?: string;
    gender?: Gender | null;
    house?: boolean;
    countIn: string;
    defaultSort: ListingSort;
    sorts: ListingSort[];
};

export type ListingProps = {
    listing: Listing;
    products: ProductPage;
    total: number;
    filters: ListingFilters;
    facets?: ListingFacets;
    seo: ListingSeo;
};

export type ProductSize = {
    id: number;
    ml: number;
    price: number;
    compareAt: number | null;
    inStock: boolean;
    maxQty: number;
};

export type ProductImage = {
    avif: { src: string; srcset: string };
    webp: { src: string; srcset: string } | null;
};

export type ProductDetail = {
    id: number;
    slug: string;
    name: string;
    brand: { name: string; latin: string; href: string; house: boolean };
    description: string | null;
    gender: Gender;
    concentration: string;
    concentrationName: string;
    family: string | null;
    notes: { top: string[]; heart: string[]; base: string[] };
    sizes: ProductSize[];
    inStock: boolean;
    images: ProductImage[];
};

export type Suggestions = {
    products: (Pick<
        StoreCard,
        | 'id'
        | 'name'
        | 'brand'
        | 'house'
        | 'gender'
        | 'href'
        | 'image'
        | 'inStock'
    > & { price: number | null })[];
    brands: { name: string; house: boolean; href: string }[];
};

// Cart and checkout (P07): prices and totals are the server's (integer IQD).
export type CartProblem =
    | { code: 'unavailable' | 'sold_out' }
    | { code: 'insufficient' | 'over_limit'; max: number }
    | { code: 'price_changed'; from: number; to: number };

export type CartLine = {
    variant: number;
    name: string;
    brand: string;
    gender: Gender;
    size: number;
    qty: number;
    unitPrice: number;
    lineTotal: number;
    /** min(stock, per-line limit); 0 when the size is not on sale */
    max: number;
    href: string | null;
    image: { src: string; srcset: string } | null;
    problem: CartProblem | null;
};

export type CartView = {
    lines: CartLine[];
    subtotal: number;
    count: number;
    /** a line must be removed or reduced before checkout */
    blocked: boolean;
    priceNotes: boolean;
};
