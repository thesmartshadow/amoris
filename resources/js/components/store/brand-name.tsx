// A brand name inside any sentence or label (P09, a11y A8/B2): a Latin name keeps its own direction
// and is read with an English voice; an Arabic one keeps the page's language.
import { LATIN } from '@/components/store/store-card';

export function BrandName({ name }: { name: string }) {
    const latin = LATIN.test(name);

    return (
        <bdi dir={latin ? 'ltr' : 'auto'} lang={latin ? 'en' : undefined}>
            {name}
        </bdi>
    );
}
