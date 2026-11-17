// Sheet (cart drawer) and Dialog on Radix Dialog, restyled. Overlays are the
// only elevated surfaces (one soft shadow); motion is a fade only.
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const Overlay = DialogPrimitive.Root;
export const OverlayTrigger = DialogPrimitive.Trigger;
export const OverlayClose = DialogPrimitive.Close;

function Backdrop() {
    return (
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-900/45 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
    );
}

/** Side sheet at the inline end (left in Arabic, right in English), or the start (menus);
 *  `bottom`: a bottom sheet in the thumb zone on phones, the end-side sheet from `lg` (filters).
 *  `footer` stays pinned under the scrolling body (the sheet's main action). */
export function SheetContent({
    title,
    description,
    closeLabel,
    side = 'end',
    children,
    footer,
    className,
}: {
    title: string;
    /** read after the title; defaults to the title (never announced twice when given) */
    description?: string;
    closeLabel: string;
    side?: 'start' | 'end' | 'bottom';
    children: ReactNode;
    footer?: ReactNode;
    className?: string;
}) {
    return (
        <DialogPrimitive.Portal>
            <Backdrop />
            <DialogPrimitive.Content
                {...(description ? {} : { 'aria-describedby': undefined })}
                className={cn(
                    'fixed inset-y-0 z-50 flex w-full max-w-md flex-col border-t border-t-foil-500 bg-ivory-50 text-ink-900 shadow-overlay outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0',
                    side === 'end' && 'end-0 border-s border-s-ink-600',
                    side === 'start' && 'start-0 border-e border-e-ink-600',
                    side === 'bottom' &&
                        'max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:max-h-[88svh] max-lg:max-w-none max-lg:pb-[env(safe-area-inset-bottom)] lg:end-0 lg:border-s lg:border-s-ink-600',
                    className,
                )}
            >
                <div className="flex min-h-16 items-center justify-between border-b border-sand-300 ps-6 pe-2">
                    <DialogPrimitive.Title className="font-display text-xl">
                        {title}
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Close
                        aria-label={closeLabel}
                        className="grid size-11 place-items-center outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-foil-ink"
                    >
                        <XIcon className="size-5" />
                    </DialogPrimitive.Close>
                </div>
                {/* only a real description: the title alone is not read twice */}
                {description && (
                    <DialogPrimitive.Description className="sr-only">
                        {description}
                    </DialogPrimitive.Description>
                )}
                <div className="flex-1 [scrollbar-width:thin] [scrollbar-color:var(--color-sand-300)_transparent] overflow-y-auto overscroll-contain">
                    {children}
                </div>
                {footer && (
                    <div className="border-t border-sand-300 bg-ivory-50 px-4 py-3">
                        {footer}
                    </div>
                )}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}

export function DialogContent({
    title,
    description,
    children,
    className,
    ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, 'title'> & {
    title: string;
    description: string;
}) {
    return (
        <DialogPrimitive.Portal>
            <Backdrop />
            <DialogPrimitive.Content
                className={cn(
                    'fixed start-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-y-1/2 gap-4 border-t border-foil-500 bg-ivory-50 p-6 text-ink-900 shadow-overlay outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 ltr:-translate-x-1/2 rtl:translate-x-1/2',
                    className,
                )}
                {...props}
            >
                <DialogPrimitive.Title className="font-display text-xl">
                    {title}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-base text-ink-600">
                    {description}
                </DialogPrimitive.Description>
                {children}
            </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
    );
}
