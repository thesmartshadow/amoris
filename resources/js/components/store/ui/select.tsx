// Select on Radix (shadcn behaviour), restyled with tokens.
import { usePage } from '@inertiajs/react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { controlClass } from './field';
import { overlayMotion } from './overlay';

/** P09 (a11y A14): Radix's keyboard and typeahead logic follows the page's direction */
export function Select(props: ComponentProps<typeof SelectPrimitive.Root>) {
    const { locale } = usePage().props;

    return (
        <SelectPrimitive.Root
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            {...props}
        />
    );
}
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({
    className,
    children,
    ...props
}: ComponentProps<typeof SelectPrimitive.Trigger>) {
    return (
        <SelectPrimitive.Trigger
            className={cn(
                controlClass,
                'flex items-center justify-between gap-2 text-start data-placeholder:text-ink-600',
                className,
            )}
            {...props}
        >
            {children}
            <SelectPrimitive.Icon asChild>
                <ChevronDownIcon className="size-4 text-ink-600" />
            </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
    );
}

export function SelectContent({
    className,
    children,
    ...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Content
                position="popper"
                sideOffset={4}
                className={cn(
                    'z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden border border-ink-600 bg-ivory-50 text-ink-900 shadow-overlay',
                    overlayMotion.dialog,
                    className,
                )}
                {...props}
            >
                <SelectPrimitive.Viewport className="p-1">
                    {children}
                </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
    );
}

export function SelectItem({
    className,
    children,
    ...props
}: ComponentProps<typeof SelectPrimitive.Item>) {
    return (
        <SelectPrimitive.Item
            className={cn(
                'relative flex min-h-11 cursor-default items-center gap-2 ps-8 pe-3 text-base outline-none select-none data-disabled:opacity-50 data-highlighted:bg-ivory-100',
                className,
            )}
            {...props}
        >
            <span className="absolute start-2 flex size-4 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                    <CheckIcon className="size-4 text-foil-ink" />
                </SelectPrimitive.ItemIndicator>
            </span>
            <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        </SelectPrimitive.Item>
    );
}
