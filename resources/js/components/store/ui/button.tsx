// AMORIS button (DESIGN.md §8): rectangular, generous padding, foil focus frame.
// tone="paper" on ivory surfaces, tone="field" on navy/wine fields.
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
    'inline-flex min-h-11 items-center justify-center gap-2 px-8 text-sm font-medium whitespace-nowrap transition-colors duration-(--dur-2) ease-out outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                primary: '',
                secondary: 'border',
                text: 'min-h-11 px-0',
            },
            // focus ring ≥ 3:1 against its surface (P05 audit): dark foil on paper, foil on fields
            tone: {
                paper: 'focus-visible:outline-foil-ink',
                field: 'focus-visible:outline-foil-500',
            },
        },
        compoundVariants: [
            {
                variant: 'primary',
                tone: 'paper',
                className:
                    'foil-sheen border border-foil-500 bg-g-fill text-ivory-50 hover:bg-g-fill-hover',
            },
            {
                variant: 'primary',
                tone: 'field',
                className:
                    // bordered on small screens (foil budget at 390), foil material from lg
                    'foil-sheen border border-foil-500 text-ivory-50 lg:foil lg:text-navy-900',
            },
            {
                variant: 'secondary',
                tone: 'paper',
                className:
                    'border-ink-900 text-ink-900 hover:border-foil-ink hover:text-foil-ink',
            },
            {
                variant: 'secondary',
                tone: 'field',
                className:
                    'border-line-on-field text-ivory-50 hover:border-foil-500',
            },
            {
                variant: 'text',
                tone: 'paper',
                className:
                    'text-ink-900 underline-offset-4 hover:underline hover:decoration-foil-ink',
            },
            {
                variant: 'text',
                tone: 'field',
                className:
                    'text-ivory-50 underline-offset-4 hover:underline hover:decoration-foil-500',
            },
        ],
        defaultVariants: { variant: 'primary', tone: 'paper' },
    },
);

export function Button({
    className,
    variant,
    tone,
    asChild = false,
    ...props
}: ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
    const Comp = asChild ? Slot : 'button';

    return (
        <Comp
            className={cn(buttonVariants({ variant, tone }), className)}
            {...props}
        />
    );
}
