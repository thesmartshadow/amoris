// Form field: label above, 1px boxed input (2px radius), hint or plain-language error.
import type { ChangeEvent, ComponentProps, ReactNode, Ref } from 'react';
import { useId, useLayoutEffect, useRef } from 'react';
import { takeChosenBeforeHydration } from '@/lib/pre-hydration';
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

/**
 * P08: what was typed before the page hydrated is kept. React hydrates a controlled field
 * without touching its DOM text, but the form state stays empty — the next render then wiped
 * the field and the form posted nothing (seen in e2e: «البريد الإلكتروني مطلوب» after typing
 * right after load). On mount, a DOM value that differs from the state is handed to onChange
 * once. Browser autofill before hydration is kept the same way.
 */
export function useKeepTypedValue<
    T extends HTMLInputElement | HTMLTextAreaElement,
>(
    value: unknown,
    onChange: ((event: ChangeEvent<T>) => void) | undefined,
    ref?: Ref<T>,
): (element: T | null) => void {
    const local = useRef<T | null>(null);
    useLayoutEffect(() => {
        const element = local.current;
        if (
            element &&
            onChange &&
            typeof value === 'string' &&
            element.value !== '' &&
            element.value !== value
        ) {
            onChange({
                target: element,
                currentTarget: element,
            } as ChangeEvent<T>);
        }
        // mount only: the hydrating render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (element) => {
        local.current = element;
        if (typeof ref === 'function') {
            ref(element);
        } else if (ref) {
            ref.current = element;
        }
    };
}

export function Input({ className, ref, ...props }: ComponentProps<'input'>) {
    const keep = useKeepTypedValue(props.value, props.onChange, ref);

    return (
        <input ref={keep} className={cn(controlClass, className)} {...props} />
    );
}

/** A multi-line field (notes); keeps text typed before hydration like Input. */
export function Textarea({
    className,
    ref,
    ...props
}: ComponentProps<'textarea'>) {
    const keep = useKeepTypedValue(props.value, props.onChange, ref);

    return (
        <textarea
            ref={keep}
            className={cn(controlClass, 'py-2', className)}
            {...props}
        />
    );
}

/**
 * P10a-QA D-5: a <select> keeps what was chosen before hydration (React's hydration resets it to
 * the form state). Call once in the form's component with the select's name; on mount the choice
 * recorded by app.tsx, if any, is handed to the form.
 */
export function useKeepChosenValue(
    name: string,
    value: string,
    onChange: (value: string) => void,
): void {
    useLayoutEffect(() => {
        const chosen = takeChosenBeforeHydration(name);
        if (chosen !== undefined && chosen !== value) {
            onChange(chosen);
        }
        // mount only: the hydrating render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}

/**
 * P10a-QA D-7: a radio tapped before hydration stays checked in the page (React keeps a radio's
 * native `checked` when it hydrates) while the state keeps the old choice — the size looked chosen
 * but the old one went to the cart, and tapping it again fired nothing (it was already checked).
 * On mount, the checked radio (`data-choice`) inside `container` that differs from `selected` is
 * handed to the component.
 */
export function useKeepCheckedRadio(
    container: { current: HTMLElement | null },
    selected: string,
    onChange: (choice: string) => void,
): void {
    useLayoutEffect(() => {
        const checked = container.current?.querySelector<HTMLInputElement>(
            'input[type="radio"][data-choice]:checked',
        );
        const choice = checked?.dataset.choice;
        if (choice !== undefined && choice !== selected) {
            onChange(choice);
        }
        // mount only: the hydrating render
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}
