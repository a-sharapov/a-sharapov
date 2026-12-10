import { Quaternion, Vector3 } from 'three';
import type { NavItem, XYZ } from '#lib/common/types.ts';
import { PILE_LEVELS } from './carry';
import { LAMP, onFrame, PAPER_PLANE, PILE_PLACE } from './layout';
import { add, scale } from './shots';
import { ACTOR_SHOTS, PILE_FOOTPRINTS, SLIDES } from './staging';
import type { Actor, DeskProp, DeskSpot } from './state.svelte';

export type DeskLinks = Partial<Record<Actor, NavItem>>;

export type DeskBox = { position: XYZ; size: XYZ; yaw: number };

var _ACTORS = Object.keys(ACTOR_SHOTS) as Actor[];

export var deskLinks = (nav: NavItem[]): DeskLinks =>
  Object.fromEntries(
    _ACTORS.flatMap((actor) =>
      ((item) => (item ? [[actor, item]] : []))(
        nav.find(({ shot }) => shot === ACTOR_SHOTS[actor])
      )
    )
  );

export var DESK = {
  slide: { resume: 1.6, sketchbook: 1.2 } as Partial<Record<Actor, number>>,
  halo: { resume: 1.5 } as Partial<Record<Actor, number>>,
  rock: 0.2,
  rustle: 0.8,
  gain: 0.5,
  hold: 2,
};

var _unit = (vector: XYZ): XYZ =>
  ((length) => (length > 0 ? scale(vector, 1 / length) : vector))(
    Math.hypot(...vector)
  );

export var DESK_SLIDES = Object.fromEntries(
  _ACTORS.map((actor) => [
    actor,
    scale(_unit(SLIDES[actor]), DESK.slide[actor] ?? 0),
  ])
) as Record<Actor, XYZ>;

export var DESK_BOXES = Object.fromEntries(
  _ACTORS.flatMap((actor) =>
    ((footprint, level, halo) =>
      footprint && level
        ? [
            [
              actor,
              {
                position: [
                  footprint.center[0],
                  (level[0] + level[1]) / 2,
                  footprint.center[1],
                ],
                size: [
                  (footprint.half[0] + halo) * 2,
                  level[1] - level[0],
                  (footprint.half[1] + halo) * 2,
                ],
                yaw: footprint.yaw,
              },
            ],
          ]
        : [])(PILE_FOOTPRINTS[actor], PILE_LEVELS[actor], DESK.halo[actor] ?? 0)
  )
) as Partial<Record<Actor, DeskBox>>;

export var DESK_PLANE = PAPER_PLANE;

var _nearPile = (right: number, depth: number): XYZ =>
  add(PILE_PLACE.position, onFrame(right, depth));

export var DESK_PROPS: Record<DeskProp, string[]> = {
  lamp: ['lamp'],
  holder: ['penHolder', 'tool-pen', 'tool-pencil', 'tool-stylus'],
};

export var DESK_OUTLINES: Record<string, string> = {
  lamp: 'lampShade',
  lampBase: 'lampBase',
};

export var isProp = (spot: DeskSpot): spot is DeskProp => spot in DESK_PROPS;

export var DESK_ANCHORS: Partial<Record<DeskSpot, XYZ>> = {
  resume: _nearPile(-1.2, 24),
  sketchbook: _nearPile(17.6, -5),
  plane: add(PAPER_PLANE.position, onFrame(1, 3.6)),
  lamp: add(LAMP.base, onFrame(-2.4, 4.6)),
};

export var deskPivot = (dart: XYZ[]): XYZ =>
  ((floor) =>
    ((keel) => [keel[0], floor, 0] as XYZ)(
      dart
        .filter(({ 1: y }) => y - floor < 1e-3)
        .reduce((best, vertex) => (vertex[0] > best[0] ? vertex : best))
    ))(Math.min(...dart.map(({ 1: y }) => y)));

var _Z = new Vector3(0, 0, 1);
var _tilt = new Quaternion();
var _pivot = new Vector3();
var _swept = new Vector3();

export var rockPlane = (
  pivot: XYZ,
  angle: number,
  position: Vector3,
  quaternion: Quaternion
) => (
  _tilt.setFromAxisAngle(_Z, -angle),
  position.add(
    _pivot
      .set(...pivot)
      .sub(_swept.set(...pivot).applyQuaternion(_tilt))
      .applyQuaternion(quaternion)
  ),
  quaternion.multiply(_tilt)
);

export var rustleDue = (now: number, last: number) => now - last >= DESK.rustle;

type Point = [x: number, y: number];

var _turn = (o: Point, a: Point, b: Point) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

var _lean = (hull: Point[], point: Point): Point[] =>
  hull.length >= 2 && _turn(hull.at(-2)!, hull.at(-1)!, point) <= 0
    ? _lean(hull.slice(0, -1), point)
    : hull;

var _chain = (points: Point[]) =>
  points.reduce<Point[]>((hull, point) => [..._lean(hull, point), point], []);

export var hullOf = (points: Point[]): Point[] =>
  ((sorted) =>
    sorted.length < 3
      ? sorted
      : [
          ..._chain(sorted).slice(0, -1),
          ..._chain(sorted.toReversed()).slice(0, -1),
        ])(points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]));

var _off = (from: Point, point: Point, to: Point) =>
  ((span) =>
    span > 0
      ? Math.abs(_turn(from, point, to)) / span
      : Math.hypot(point[0] - from[0], point[1] - from[1]))(
    Math.hypot(to[0] - from[0], to[1] - from[1])
  );

export var thinOf = (hull: Point[], tolerance = 0.75): Point[] =>
  hull.reduce<Point[]>(
    (kept, point, i) =>
      kept.length === 0 ||
      _off(kept.at(-1)!, point, hull[(i + 1) % hull.length]!) >= tolerance
        ? [...kept, point]
        : kept,
    []
  );
