// Sheet (cart drawer) and Dialog on Radix Dialog, restyled. Overlays are the
// only elevated surfaces (one soft shadow). Motion (P08, DESIGN §10 shop surfaces): in with a
// fade + 12 px from their edge at --dur-2, out with a fade at --dur-1, --ease-out; every store
// overlay (search, filter sheet, gallery zoom, select) uses these. Reduced motion: none.
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { XIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const Overlay = DialogPrimitive.Root;
export const OverlayTrigger = DialogPrimitive.Trigger;
export const OverlayClose = DialogPrimitive.Close;

/** Enter/exit timing shared by every overlay part. */
const timing =
    'duration-(--dur-2) ease-(--ease-out) data-[state=closed]:duration-(--dur-1) data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0';

export const overlayMotion = {
    backdrop: timing,
    /** sheets at the inline end (cart, filters from lg) */
    sheetEnd: `${timing} data-[state=open]:slide-in-from-end-3`,
    sheetStart: `${timing} data-[state=open]:slide-in-from-start-3`,
    /** bottom sheet on phones, end sheet from lg */
    sheetBottom: `${timing} max-lg:data-[state=open]:slide-in-from-bottom-3 lg:data-[state=open]:slide-in-from-end-3`,
    /** dialogs and popovers rise 8 px */
    dialog: `${timing} data-[state=open]:slide-in-from-bottom-2`,
} as const;

function Backdrop() {
    return (
        <DialogPrimitive.Overlay
            className={cn(
                'fixed inset-0 z-50 bg-ink-900/45',
                overlayMotion.backdrop,
            )}
        />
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
    onCloseAutoFocus,
}: {
    title: string;
    /** read after the title; defaults to the title (never announced twice when given) */
    description?: string;
    closeLabel: string;
    side?: 'start' | 'end' | 'bottom';
    children: ReactNode;
    footer?: ReactNode;
    className?: string;
    /** where focus goes on close when the opener may be gone (P09) */
    onCloseAutoFocus?: (event: Event) => void;
}) {
    return (
        <DialogPrimitive.Portal>
            <Backdrop />
            <DialogPrimitive.Content
                {...(description ? {} : { 'aria-describedby': undefined })}
                onCloseAutoFocus={onCloseAutoFocus}
                className={cn(
                    'fixed inset-y-0 z-50 flex w-full max-w-md flex-col border-t border-t-foil-500 bg-ivory-50 text-ink-900 shadow-overlay outline-none',
                    side === 'end' &&
                        cn(
                            'end-0 border-s border-s-ink-600',
                            overlayMotion.sheetEnd,
                        ),
                    side === 'start' &&
                        cn(
                            'start-0 border-e border-e-ink-600',
                            overlayMotion.sheetStart,
                        ),
                    side === 'bottom' &&
                        cn(
                            'max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:max-h-[88svh] max-lg:max-w-none max-lg:pb-[env(safe-area-inset-bottom)] lg:end-0 lg:border-s lg:border-s-ink-600',
                            overlayMotion.sheetBottom,
                        ),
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
                    'fixed start-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-y-1/2 gap-4 border-t border-foil-500 bg-ivory-50 p-6 text-ink-900 shadow-overlay outline-none ltr:-translate-x-1/2 rtl:translate-x-1/2',
                    overlayMotion.dialog,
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
