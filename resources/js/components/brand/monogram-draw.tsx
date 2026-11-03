// The monogram drawn from its centrelines (signature moment 1). Same geometry as
// the filled logo; animation lives in the `monogram-draw` utility (tokens.css).
import type { SVGProps } from 'react';
import { monogramLines } from './logo-paths';

export function MonogramDraw({
    title = '',
    className,
    ...props
}: Omit<SVGProps<SVGSVGElement>, 'children'> & { title?: string }) {
    return (
        <svg
            viewBox={monogramLines.viewBox}
            fill="none"
            stroke="currentColor"
            strokeWidth={monogramLines.strokeWidth}
            strokeLinecap="butt"
            strokeLinejoin="miter"
            role={title ? 'img' : undefined}
            aria-label={title || undefined}
            aria-hidden={title ? undefined : true}
            className={`monogram-draw overflow-visible ${className ?? ''}`}
            {...props}
        >
            {monogramLines.paths.map((d) => (
                <path key={d} d={d} pathLength={1} />
            ))}
        </svg>
    );
}
