// Checkbox on Radix, restyled: square, ink border, navy fill with foil check.
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { CheckIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

export function Checkbox({
    label,
    className,
    ...props
}: ComponentProps<typeof CheckboxPrimitive.Root> & { label: ReactNode }) {
    const id = useId();

    return (
        <div className="flex min-h-11 items-center gap-3">
            <CheckboxPrimitive.Root
                id={id}
                className={cn(
                    'grid size-5 shrink-0 place-items-center border border-ink-600 bg-ivory-50 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500 data-[state=checked]:border-navy-900 data-[state=checked]:bg-navy-900',
                    className,
                )}
                {...props}
            >
                <CheckboxPrimitive.Indicator>
                    <CheckIcon className="size-3.5 text-foil-500" />
                </CheckboxPrimitive.Indicator>
            </CheckboxPrimitive.Root>
            <label htmlFor={id} className="text-base text-ink-900">
                {label}
            </label>
        </div>
    );
}
