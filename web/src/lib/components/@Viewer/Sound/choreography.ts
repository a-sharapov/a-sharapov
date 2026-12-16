import { clamp } from '#lib/common/utils.ts';
import {
  contact,
  crossed,
  rustleActivity,
} from '#lib/components/@UX/Sound/cues.ts';
import type { Cue } from '#lib/components/@UX/Sound/voices.ts';
import {
  carryTravel,
  SKETCH_TIMELINE,
  type Tool,
  toolAt,
} from '../Scene/timing';

export type Carried = 'resume' | 'sketchbook' | 'tablet';

type Material = { lift: Cue; land: Cue; tool: Tool; tock: Cue };
type Hit = (cue: Cue, gain: number, tool?: Tool) => void;

export var MATERIALS: Record<Carried, Material> = {
  resume: { lift: 'paperLift', land: 'paperPat', tool: 'pen', tock: 'penTock' },
  sketchbook: {
    lift: 'bookLift',
    land: 'bookPat',
    tool: 'pencil',
    tock: 'pencilTock',
  },
  tablet: {
    lift: 'tabletLift',
    land: 'tabletPat',
    tool: 'stylus',
    tock: 'stylusTock',
  },
};

export var CARRIED = Object.keys(MATERIALS) as Carried[];

var _open = (progress: number) =>
  (({ 0: a, 1: b }) => clamp((progress - a) / (b - a)))(SKETCH_TIMELINE.open);

var _cover = (previous: number, next: number, hit: Hit) =>
  ((a, b) =>
    void (crossed(a, b, 0.22) === 1 && hit('strap', 1),
    crossed(a, b, 0.87) === 1 && hit('coverOpen', 1),
    crossed(a, b, 0.33) === -1 && hit('coverClose', 1),
    crossed(a, b, 0.08) === -1 && hit('strap', 0.74)))(
    _open(previous),
    _open(next)
  );

export var coverRustle = (previous: number, next: number, delta: number) =>
  delta > 0 && Math.abs(next - previous) < 0.5
    ? 0.46 *
      rustleActivity(
        (Math.max(0.27, _open(next)) - Math.max(0.27, _open(previous))) / delta,
        2.8
      )
    : 0;

export var carriedCues = (
  name: Carried,
  previous: number,
  next: number,
  hit: Hit,
  exchanging = false
) => {
  const part = MATERIALS[name];
  const touch = contact(carryTravel(name, previous), carryTravel(name, next));
  const tool = contact(toolAt(part.tool, previous), toolAt(part.tool, next));
  void (Math.abs(next - previous) > 0.9
    ? next > previous && hit(part.land, 0.48)
    : (touch && hit(part[touch.event], next < previous ? 0.58 : 1),
      tool &&
        (tool.home
          ? (tool.event === 'land' || !exchanging) &&
            hit('clink', tool.event === 'land' ? 0.81 : 0.38, part.tool)
          : tool.event === 'land' && hit(part.tock, 1, part.tool)),
      name === 'sketchbook' && _cover(previous, next, hit),
      name === 'tablet' &&
        crossed(previous, next, 0.68) === 1 &&
        hit('tone', 1)));
};

export var cardCues = (previous: number, next: number, hit: Hit) =>
  ((edge, turn) =>
    void (edge === 1 && hit('slide', 1),
    turn && hit('flick', turn > 0 ? 1 : 0.75),
    edge === -1 && hit('tap', 1)))(
    crossed(previous, next, 0.02),
    crossed(previous, next, 0.35)
  );
