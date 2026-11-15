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
    policies: string[];
};
