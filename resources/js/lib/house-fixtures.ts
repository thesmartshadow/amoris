// Design-lab fixtures (P01c): the AMORIS house line. Names and prices are lab
// placeholders until the client's product sheet arrives (PROGRESS.md open items);
// the photos show 50 ml EDP.
import type { ProductFixture } from './store-fixtures';

type NoteList = { top: string[]; heart: string[]; base: string[] };

export type HouseFixture = ProductFixture & {
    house: true;
    gender: 'men' | 'women';
    /** P01d lab PLACEHOLDERS — no data sheet yet (PROGRESS.md open item "AMORIS notes per scent") */
    houseNotes: { ar: NoteList; en: NoteList };
};

export const houseProducts: HouseFixture[] = [
    {
        id: 101,
        house: true,
        brand: 'AMORIS',
        name: { ar: 'أموريس للرجال', en: 'AMORIS for men' },
        gender: 'men',
        concentration: 'Eau de Parfum',
        sizes: [{ ml: 50, price: 45000, inStock: true }],
        shape: 'column',
        houseNotes: {
            ar: {
                top: ['برغموت', 'هيل'],
                heart: ['لافندر', 'جلد'],
                base: ['عود', 'عنبر'],
            },
            en: {
                top: ['Bergamot', 'cardamom'],
                heart: ['Lavender', 'leather'],
                base: ['Oud', 'amber'],
            },
        },
    },
    {
        id: 102,
        house: true,
        brand: 'AMORIS',
        name: { ar: 'أموريس للنساء', en: 'AMORIS for women' },
        gender: 'women',
        concentration: 'Eau de Parfum',
        sizes: [{ ml: 50, price: 45000, inStock: true }],
        shape: 'flacon',
        houseNotes: {
            ar: {
                top: ['توت أحمر', 'برغموت'],
                heart: ['ورد', 'ياسمين'],
                base: ['مسك', 'فانيلا'],
            },
            en: {
                top: ['Red berries', 'bergamot'],
                heart: ['Rose', 'jasmine'],
                base: ['Musk', 'vanilla'],
            },
        },
    },
];

export function isHouse(
    product: ProductFixture | HouseFixture,
): product is HouseFixture {
    return 'house' in product;
}
