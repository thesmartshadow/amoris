// Shared, render-free state of the Two Boxes hero: the DOM (clip-path panels,
// stills) and the 3D scene read the same motion values, so they never drift.
import type { MotionValue } from 'motion/react';
import type { BottleGender } from './three/materials';

export type Side = BottleGender;

export type HeroState = {
    /** Men's share of the hero width: 0.5 at rest, 0.62 when men is open, 0.38 when women is. */
    split: MotionValue<number>;
    /** 0 = bottles inside their boxes (intro), 1 = standing in the hero. */
    rise: MotionValue<number>;
    /** Which box is open (hover/focus/tap), or none. */
    active: MotionValue<Side | 'none'>;
    /** Counts sweeps: each open plays one light sweep on that bottle. */
    sweep: MotionValue<number>;
    rtl: boolean;
};

export const SPLIT = { rest: 0.5, open: 0.62, closed: 0.38 } as const;

/** Bottle placement in hero pixels, shared by the stills and the 3D scene. */
export type BottleSlot = {
    /** centre x from the physical left edge, px */
    x: number;
    /** base line from the top edge, px */
    baseY: number;
    /** total bottle height (cap to base), px */
    height: number;
    /** turn around the vertical axis, degrees (+ faces the physical right) */
    turn: number;
    /** 0 at rest, 1 open (steps forward), −1 receding */
    emphasis: number;
};

/**
 * Where each bottle stands for a given split. Bottles stand near the spine, text
 * sits at the outer edge; the open bottle faces the viewer and grows, the other
 * recedes and stays turned towards the spine.
 */
export function bottleSlot(
    side: Side,
    split: number,
    width: number,
    height: number,
    spine: number,
    rtl: boolean,
): BottleSlot {
    const share = side === 'men' ? split : 1 - split;
    // emphasis: +1 at this side's open share, −1 at its closed share
    const emphasis = Math.max(
        -1,
        Math.min(1, (share - SPLIT.rest) / (SPLIT.open - SPLIT.rest)),
    );
    const regionWidth = share * width - spine / 2;
    // the start-side box is on the physical left in LTR
    const onLeft = (side === 'men') !== rtl;
    const inner = onLeft ? regionWidth : width - regionWidth; // edge at the spine
    const fromSpine = regionWidth * (0.25 - 0.04 * emphasis);
    const x = onLeft ? inner - fromSpine : inner + fromSpine;
    // rest 0.52 H keeps the cap below the copy block; open 0.64 H, receding 0.44 H
    const scale = 0.52 + (emphasis >= 0 ? 0.12 : 0.08) * emphasis;
    const turnTowardSpine = onLeft ? 32 : -32;

    return {
        x,
        baseY: height * 0.95,
        height: height * scale,
        turn: turnTowardSpine * (1 - Math.max(0, emphasis)),
        emphasis,
    };
}

/** A one-value store: the hero hands over its state without re-rendering the page that holds it. */
export type HeroStore = {
    get: () => HeroState | null;
    set: (state: HeroState) => void;
    subscribe: (listener: () => void) => () => void;
};

export function createHeroStore(): HeroStore {
    let value: HeroState | null = null;
    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set: (state) => {
            value = state;
            listeners.forEach((l) => l());
        },
        subscribe: (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
    };
}
