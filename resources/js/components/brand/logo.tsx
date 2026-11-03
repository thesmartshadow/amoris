// AMORIS logo components. RECONSTRUCTION — pending the client's original vector
// file; geometry lives in scripts/brand/logo.py (see docs/design/LOGO-QUESTIONS.md).
import type { SVGProps } from 'react';
import {
    lockup,
    monogram,
    monogramFramed,
    wordmark,
    wordmarkFragrance,
} from './logo-paths';
import type { LogoShape } from './logo-paths';

type LogoProps = Omit<SVGProps<SVGSVGElement>, 'viewBox' | 'children'> & {
    /** Accessible name; pass an empty string when the logo is decorative. */
    title?: string;
};

function Logo({
    shape,
    title = 'AMORIS',
    ...props
}: LogoProps & { shape: LogoShape }) {
    const decorative = title === '';

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox={shape.viewBox}
            fill="currentColor"
            role={decorative ? undefined : 'img'}
            aria-hidden={decorative || undefined}
            aria-label={decorative ? undefined : title}
            focusable="false"
            {...props}
        >
            <path d={shape.d} />
        </svg>
    );
}

export const Monogram = (props: LogoProps) => (
    <Logo shape={monogram} {...props} />
);

export const MonogramFramed = (props: LogoProps) => (
    <Logo shape={monogramFramed} {...props} />
);

export const Wordmark = (props: LogoProps) => (
    <Logo shape={wordmark} {...props} />
);

export const WordmarkFragrance = (props: LogoProps) => (
    <Logo shape={wordmarkFragrance} title="AMORIS Fragrance" {...props} />
);

export const Lockup = (props: LogoProps) => (
    <Logo shape={lockup} title="AMORIS Fragrance" {...props} />
);
