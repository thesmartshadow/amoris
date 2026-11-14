// Design-lab fixtures (P01c): the AMORIS house line. Names and prices are lab
// placeholders until the client's product sheet arrives (PROGRESS.md open items);
// the photos show 50 ml EDP.
import type { ProductFixture } from './store-fixtures';

export type HouseFixture = ProductFixture & {
    house: true;
    gender: 'men' | 'women';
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
    },
];

export function isHouse(
    product: ProductFixture | HouseFixture,
): product is HouseFixture {
    return 'house' in product;
}
