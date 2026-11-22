// Password field with a "show password" toggle (owner, P06: no confirmation field). The input
// stays LTR (Latin passwords read left to right in both languages); the toggle sits at the
// physical end of the box so it never covers the characters being typed.
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { controlClass, useKeepTypedValue } from './field';

/** the customer password rule (server: PasswordValidationRules::customerPassword) */
export const PASSWORD_MIN = 8;

export function PasswordInput({
    className,
    ref,
    ...props
}: Omit<ComponentProps<'input'>, 'type'>) {
    const t = useT();
    const [shown, setShown] = useState(false);
    const keep = useKeepTypedValue(props.value, props.onChange, ref);

    return (
        <div dir="ltr" className="relative">
            <input
                {...props}
                ref={keep}
                type={shown ? 'text' : 'password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={cn(controlClass, 'pe-12', className)}
            />
            <button
                type="button"
                aria-controls={props.id}
                aria-label={t(
                    shown
                        ? 'store.auth.password.hide'
                        : 'store.auth.password.show',
                )}
                // keeps the keyboard open on phones: the input does not lose focus on tap
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShown((s) => !s)}
                className="absolute inset-y-0 end-0 grid w-11 place-items-center text-ink-600 outline-none hover:text-ink-900 focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-4 focus-visible:outline-foil-ink"
            >
                {shown ? (
                    <EyeOffIcon className="size-5" />
                ) : (
                    <EyeIcon className="size-5" />
                )}
            </button>
        </div>
    );
}
