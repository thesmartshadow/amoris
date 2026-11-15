// The AMORIS house bottle stills (P01c, AVIF + WebP, 320/640 w), shared by the storefront
// cards and the lab.
type Side = 'men' | 'women';

export function stillSrc(side: Side, angle: 'front' | 'p32' | 'm32') {
    const base = `/images/amoris/bottle-${side}-${angle}`;

    return {
        avif: `${base}-320.avif 320w, ${base}-640.avif 640w`,
        webp: `${base}-320.webp 320w, ${base}-640.webp 640w`,
        fallback: `${base}-640.webp`,
    };
}

export function BottleStill({
    side,
    angle,
    sizes,
    className,
    alt = '',
    eager = false,
}: {
    side: Side;
    angle: 'front' | 'p32' | 'm32';
    sizes: string;
    className?: string;
    alt?: string;
    eager?: boolean;
}) {
    const src = stillSrc(side, angle);

    return (
        <picture>
            <source type="image/avif" srcSet={src.avif} sizes={sizes} />
            <source type="image/webp" srcSet={src.webp} sizes={sizes} />
            <img
                src={src.fallback}
                alt={alt}
                width={640}
                height={1560}
                decoding="async"
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                className={className}
            />
        </picture>
    );
}
