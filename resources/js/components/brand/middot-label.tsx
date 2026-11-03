// The packaging's middot device: ·رجالي· / ·EAU DE PARFUM·.
// Dots are separate, decorative and spaced so they never fuse with a letter
// (a dot flush against ر reads as ز).
import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    /** Latin caps label (tracked, LTR). Arabic labels are never tracked. */
    latin?: boolean;
    className?: string;
};

export function MiddotLabel({
    children,
    latin = false,
    className = '',
}: Props) {
    const dot = (
        <span aria-hidden="true" className="mx-[0.3em]">
            ·
        </span>
    );

    return (
        <span
            dir={latin ? 'ltr' : undefined}
            lang={latin ? 'en' : undefined}
            className={`inline-flex items-center ${latin ? 'label-caps' : ''} ${className}`}
        >
            {dot}
            <span className={latin ? '-me-[0.18em]' : undefined}>
                {children}
            </span>
            {dot}
        </span>
    );
}
