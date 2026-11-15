// A purchase policy (spec §3): the owner's plain text as paragraphs (never HTML).
import { StoreHead } from '@/components/store/store-head';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { CHROME_OFFSET, StoreLayout } from '@/layouts/store-layout';

type Props = { policy: string; paragraphs: string[] };

export default function Policy({ policy, paragraphs }: Props) {
    const t = useT();
    const title = t(`store.policy.${policy}` as MessageKey);

    return (
        <>
            <StoreHead title={title} />
            <main
                id="main"
                className={`bg-ivory-50 text-ink-900 ${CHROME_OFFSET}`}
            >
                <article className="mx-auto grid max-w-[68ch] gap-5 px-4 py-14 lg:py-20">
                    <h1 className="border-b border-sand-300 pb-4 font-display text-3xl lg:text-4xl">
                        {title}
                    </h1>
                    {paragraphs.map((p, i) => (
                        <p
                            key={i}
                            // owner-entered text: its own direction per paragraph
                            dir="auto"
                            className="text-base leading-[1.9] whitespace-pre-line"
                        >
                            {p}
                        </p>
                    ))}
                </article>
            </main>
        </>
    );
}

Policy.layout = StoreLayout;
