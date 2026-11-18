// Form field: label above, 1px boxed input (2px radius), hint or plain-language error.
import type { ComponentProps, ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

export const controlClass =
    'min-h-11 w-full rounded-(--radius-input) border border-ink-600 bg-ivory-50 px-3 text-base text-ink-900 outline-none placeholder:text-ink-600 focus-visible:border-navy-900 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-foil-ink aria-invalid:border-wine-900';

export function Field({
    label,
    hint,
    error,
    children,
}: {
    label: string;
    hint?: string;
    error?: string;
    children: (props: {
        id: string;
        'aria-describedby'?: string;
        'aria-invalid'?: boolean;
    }) => ReactNode;
}) {
    const id = useId();
    const noteId = `${id}-note`;

    return (
        <div className="grid gap-2">
            <label htmlFor={id} className="text-sm font-medium text-ink-900">
                {label}
            </label>
            {children({
                id,
                'aria-describedby': hint || error ? noteId : undefined,
                'aria-invalid': error ? true : undefined,
            })}
            {(error || hint) && (
                <p
                    id={noteId}
                    // a new error rises in (keyed below); a hint is simply there
                    key={error ? `e:${error}` : 'hint'}
                    className={cn(
                        'text-sm',
                        error ? 'shop-in text-wine-900' : 'text-ink-600',
                    )}
                >
                    {error ?? hint}
                </p>
            )}
        </div>
    );
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
    return <input className={cn(controlClass, className)} {...props} />;
}
