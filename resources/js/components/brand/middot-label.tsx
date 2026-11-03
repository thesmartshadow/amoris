// The packaging's middot device: ·رجالي· / ·EAU DE PARFUM·.
// Sized to its content (w-fit) so an LTR label inside an RTL grid sits at the start edge.
// The dot is a drawn box, not a glyph (raised slightly to Latin cap-middle): it never fuses with a letter (a dot
// flush against ر reads as ز) and Latin tracking cannot widen its gaps.
import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    /** Latin caps label (tracked, LTR). Arabic labels are never tracked. */
    latin?: boolean;
    className?: string;
};

function Dot({ latin }: { latin: boolean }) {
    return (
        <span
            aria-hidden="true"
            className={`mx-[0.3em] inline-block size-[0.22em] shrink-0 bg-current [clip-path:circle(50%)] ${latin ? '-translate-y-[0.08em]' : ''}`}
        />
    );
}

export function MiddotLabel({
    children,
    latin = false,
    className = '',
}: Props) {
    return (
        <span
            dir={latin ? 'ltr' : undefined}
            lang={latin ? 'en' : undefined}
            className={`inline-flex w-fit max-w-full items-center ${latin ? 'label-caps' : ''} ${className}`}
        >
            <Dot latin={latin} />
            {/* cancel the tracking after the last letter so both gaps match */}
            <span className={latin ? '-me-[0.18em]' : undefined}>
                {children}
            </span>
            <Dot latin={latin} />
        </span>
    );
}

/** Inline dot for running text that may wrap (announcement bar): stays attached to its word. */
export function InlineMiddot() {
    return (
        <span
            aria-hidden="true"
            className="mx-[0.35em] inline-block size-[0.22em] bg-current align-middle [clip-path:circle(50%)]"
        />
    );
}
