// Original placeholder bottle silhouettes (DESIGN.md §12). Clearly labelled
// placeholders until real product photos arrive — never brand bottles.
import type { SVGProps } from 'react';

export type BottleShape = 'column' | 'flacon' | 'facet' | 'slim';

const shapes: Record<
    BottleShape,
    { cap: string; neck: string; body: string; liquid: string }
> = {
    column: {
        cap: 'M45 10h30v34H45z',
        neck: 'M52 44h16v10H52z',
        body: 'M22 54h76v176H22z',
        liquid: 'M28 112h64v112H28z',
    },
    flacon: {
        cap: 'M47 22h26v28H47z',
        neck: 'M54 50h12v12H54z',
        body: 'M60 62c26 0 46 34 46 82s-20 86-46 86-46-38-46-86 20-82 46-82z',
        liquid: 'M20 150h80c-2 40-18 74-40 74s-38-34-40-74z',
    },
    facet: {
        cap: 'M44 14h32l6 40H38z',
        neck: 'M50 54h20v12H50z',
        body: 'M30 66h60l16 28v122l-16 14H30l-16-14V94z',
        liquid: 'M20 128h80v84l-12 12H32l-12-12z',
    },
    slim: {
        cap: 'M50 6h20v42H50z',
        neck: 'M55 48h10v8H55z',
        body: 'M40 56h40v178H40z',
        liquid: 'M45 120h30v108H45z',
    },
};

type Props = Omit<SVGProps<SVGSVGElement>, 'children'> & {
    shape: BottleShape;
    label?: string;
};

export function PlaceholderBottle({
    shape,
    label = 'placeholder',
    ...props
}: Props) {
    const s = shapes[shape];

    return (
        <svg
            viewBox="0 0 120 252"
            fill="currentColor"
            role="img"
            aria-label={`${label} bottle`}
            {...props}
        >
            <ellipse cx="60" cy="242" rx="46" ry="5" fillOpacity="0.14" />
            <path d={s.body} fillOpacity="0.14" />
            <path d={s.liquid} fillOpacity="0.28" />
            <path
                d={s.body}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeOpacity="0.7"
            />
            <path d={s.neck} fillOpacity="0.5" />
            <path d={s.cap} />
            <text
                x="60"
                y="196"
                textAnchor="middle"
                fontSize="7"
                fillOpacity="0.55"
            >
                {label}
            </text>
        </svg>
    );
}
