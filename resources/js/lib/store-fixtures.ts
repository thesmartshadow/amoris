// Design-lab fixtures (P01b). Product names are catalogue data (translatable in
// the database from P02), not UI copy. Bottles are placeholders.
import type { BottleShape } from '@/components/brand/placeholder-bottle';

export type Gender = 'men' | 'women' | 'unisex';

export type ProductFixture = {
    id: number;
    brand: string;
    name: { ar: string; en: string };
    gender: Gender;
    concentration: string;
    sizes: {
        ml: number;
        price: number;
        compareAt?: number;
        inStock: boolean;
    }[];
    shape: BottleShape;
    notes?: { top: string[]; heart: string[]; base: string[] };
};

export const products: ProductFixture[] = [
    {
        id: 1,
        brand: 'Dior',
        name: { ar: 'سوفاج', en: 'Sauvage' },
        gender: 'men',
        concentration: 'Eau de Parfum',
        sizes: [
            { ml: 60, price: 135000, inStock: true },
            { ml: 100, price: 185000, inStock: true },
            { ml: 200, price: 290000, inStock: false },
        ],
        shape: 'column',
        notes: {
            top: ['برغموت', 'فلفل'],
            heart: ['لافندر', 'إيلنغ'],
            base: ['عنبر', 'أرز'],
        },
    },
    {
        id: 2,
        brand: 'Chanel',
        name: { ar: 'كوكو مدموزيل', en: 'Coco Mademoiselle' },
        gender: 'women',
        concentration: 'Eau de Parfum',
        sizes: [
            { ml: 50, price: 215000, compareAt: 245000, inStock: true },
            { ml: 100, price: 299000, compareAt: 340000, inStock: true },
        ],
        shape: 'flacon',
    },
    {
        id: 3,
        brand: 'Maison Francis Kurkdjian',
        name: { ar: 'باكارات روج 540', en: 'Baccarat Rouge 540' },
        gender: 'unisex',
        concentration: 'Extrait de Parfum',
        sizes: [{ ml: 70, price: 520000, inStock: true }],
        shape: 'facet',
    },
    {
        id: 4,
        brand: 'Lattafa',
        name: { ar: 'خمرة', en: 'Khamrah' },
        gender: 'men',
        concentration: 'Eau de Parfum',
        sizes: [{ ml: 100, price: 38000, inStock: false }],
        shape: 'slim',
    },
    {
        id: 5,
        brand: 'Ajmal',
        name: {
            ar: 'عود مود الملكي بنفحات الورد الطائفي',
            en: 'Royal Oud Mood with Taif Rose',
        },
        gender: 'women',
        concentration: 'Eau de Parfum',
        sizes: [
            { ml: 75, price: 96000, inStock: true },
            { ml: 100, price: 120000, inStock: true },
        ],
        shape: 'flacon',
    },
];
