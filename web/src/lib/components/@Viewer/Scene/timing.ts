import { SENT_HOLD } from '#lib/common/constants.ts';
import { clamp } from '#lib/common/utils.ts';
import type { Actor } from './state.svelte';

export var REVEAL_AT = 0.82;
export var PLANE_FOLD = { back: 0.4, around: 0.6 };
export var THROW = ((seconds) => ({
  delay: SENT_HOLD,
  seconds,
  fold: 1.1 / seconds,
  away: 2.2 / seconds,
}))(6.9);

export type Tool = 'pen' | 'pencil' | 'stylus';

export var TOOL_WINDOWS: Record<Tool, [from: number, to: number]> = {
  pen: [0.45, 1],
  pencil: [0.45, 1],
  stylus: [0.55, 1],
};

var _CARRY_SHARE: Partial<Record<Actor, number>> = { sketchbook: 0.55 };

export var carryShare = (actor: Actor) => _CARRY_SHARE[actor] ?? 1;

export var carryTravel = (actor: Actor, p: number) =>
  clamp(p / carryShare(actor));

export var SKETCH_TIMELINE = { open: [0.58, 0.9], blank: [0.9, 1] } as const;

export var ACTOR_SECONDS: Partial<
  Record<Actor, [forth: number, back: number]>
> = {
  resume: [2.2, 2],
  sketchbook: [2.6, 2.6],
  tablet: [2.2, 2],
  plane: [2.6, 1.6],
};

export var CARRY_SPAN = 0.9;

export var carryEase = (t: number) =>
  ((x) => x * x * x * (x * (x * 6 - 15) + 10))(clamp(t / CARRY_SPAN));

export var carryTime = (p: number) =>
  p <= 0 || p >= 1
    ? clamp(p)
    : Array.from({ length: 24 }).reduce<[number, number]>(
        ({ 0: low, 1: high }) =>
          ((mid) =>
            carryEase(mid * CARRY_SPAN) < p ? [mid, high] : [low, mid])(
            (low + high) / 2
          ),
        [0, 1]
      )[1];

export var toolAt = (tool: Tool, progress: number) =>
  ((window) =>
    ((x) => x * x * (3 - 2 * x))(
      clamp((carryTime(progress) - window[0]) / (window[1] - window[0]))
    ))(TOOL_WINDOWS[tool]);
