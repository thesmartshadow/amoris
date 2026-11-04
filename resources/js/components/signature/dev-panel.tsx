// Lab-only dev panel: the `experience.*` settings (DOMAIN §9) live, plus lab switches.
// Every change applies without a reload (the mobile variant and glass tier re-visit).
import { router, usePage } from '@inertiajs/react';
import { SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import type { MessageKey } from '@/lib/i18n';
import { useMotionSafe } from '@/lib/motion/experience';
import type { MotionLevel } from '@/lib/motion/experience';
import { cn } from '@/lib/utils';
import { INTRO_SEEN_KEY } from './intro';

function Toggle({
    label,
    checked,
    onChange,
}: {
    label: MessageKey;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    const t = useT();

    return (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
            <span>{t(label)}</span>
            <input
                type="checkbox"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="size-5 accent-foil-500"
            />
        </label>
    );
}

function Choice<T extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: MessageKey;
    value: T;
    options: { value: T; label: MessageKey }[];
    onChange: (value: T) => void;
}) {
    const t = useT();

    return (
        <fieldset className="grid gap-1">
            <legend className="mb-1">{t(label)}</legend>
            <div className="flex flex-wrap gap-1">
                {options.map((o) => (
                    <button
                        key={o.value}
                        type="button"
                        aria-pressed={value === o.value}
                        onClick={() => onChange(o.value)}
                        className={cn(
                            'min-h-9 border px-3 text-xs outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500',
                            value === o.value
                                ? 'border-foil-500 bg-foil-500 text-navy-950'
                                : 'border-line-on-field',
                        )}
                    >
                        {t(o.label)}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}

export function DevPanel({ onReplayIntro }: { onReplayIntro: () => void }) {
    const t = useT();
    const { url } = usePage();
    const { settings, update } = useMotionSafe();
    const [open, setOpen] = useState(false);
    const query = new URLSearchParams(url.split('?')[1] ?? '');
    const visit = (key: string, value: string) => {
        query.set(key, value);
        router.get(`${url.split('?')[0]}?${query.toString()}`, undefined, {
            preserveScroll: true,
        });
    };

    return (
        <div className="fixed end-3 bottom-3 z-40 text-sm text-ivory-50">
            {open ? (
                <div
                    role="dialog"
                    aria-label={t('lab.dev.title')}
                    className="grid w-72 gap-3 border-t border-foil-500 bg-navy-950 p-4 shadow-overlay"
                >
                    <div className="flex items-center justify-between">
                        <strong className="font-medium">
                            {t('lab.dev.title')}
                        </strong>
                        <button
                            type="button"
                            aria-label={t('lab.dev.close')}
                            onClick={() => setOpen(false)}
                            className="grid size-9 place-items-center outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-foil-500"
                        >
                            <XIcon className="size-4" />
                        </button>
                    </div>
                    <Toggle
                        label="lab.dev.reduced"
                        checked={settings.forceReducedMotion}
                        onChange={(v) => update({ forceReducedMotion: v })}
                    />
                    <Toggle
                        label="lab.dev.enable_3d"
                        checked={settings.enable3dHero}
                        onChange={(v) => update({ enable3dHero: v })}
                    />
                    <Toggle
                        label="lab.dev.enable_intro"
                        checked={settings.enableIntroAnimation}
                        onChange={(v) => update({ enableIntroAnimation: v })}
                    />
                    <Choice<MotionLevel>
                        label="lab.dev.motion_level"
                        value={settings.motionLevel}
                        options={[
                            { value: 'full', label: 'lab.dev.level_full' },
                            {
                                value: 'reduced',
                                label: 'lab.dev.level_reduced',
                            },
                        ]}
                        onChange={(v) => update({ motionLevel: v })}
                    />
                    <Choice<'tap' | 'snap'>
                        label="lab.dev.mobile"
                        value={query.get('mobile') === 'snap' ? 'snap' : 'tap'}
                        options={[
                            { value: 'tap', label: 'lab.dev.mobile_tap' },
                            { value: 'snap', label: 'lab.dev.mobile_snap' },
                        ]}
                        onChange={(v) => visit('mobile', v)}
                    />
                    <Choice<'auto' | 'high' | 'low'>
                        label="lab.dev.tier"
                        value={
                            (query.get('tier') as 'high' | 'low' | null) ??
                            'auto'
                        }
                        options={[
                            { value: 'auto', label: 'lab.dev.tier_auto' },
                            { value: 'high', label: 'lab.dev.tier_high' },
                            { value: 'low', label: 'lab.dev.tier_low' },
                        ]}
                        onChange={(v) => visit('tier', v)}
                    />
                    <button
                        type="button"
                        onClick={() => {
                            try {
                                window.sessionStorage.removeItem(
                                    INTRO_SEEN_KEY,
                                );
                            } catch {
                                // ignore: replay still runs on this page
                            }
                            window.scrollTo({ top: 0 });
                            onReplayIntro();
                        }}
                        className="min-h-11 border border-foil-500 px-3 outline-none hover:bg-navy-800 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                    >
                        {t('lab.dev.replay')}
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    aria-label={t('lab.dev.title')}
                    onClick={() => setOpen(true)}
                    className="grid size-11 place-items-center border border-foil-500 bg-navy-950 outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foil-500"
                >
                    <SlidersHorizontalIcon className="size-5" />
                </button>
            )}
        </div>
    );
}
