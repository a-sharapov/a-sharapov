import { describe, expect, test } from 'bun:test';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { NavItem, XYZ } from '#lib/common/types.ts';
import { PILE_LEVELS, roomGap } from '#lib/components/@Viewer/Scene/carry.ts';
import {
  DESK,
  DESK_ANCHORS,
  DESK_BOXES,
  DESK_PLANE,
  DESK_SLIDES,
  deskLinks,
  deskPivot,
  hullOf,
  rockPlane,
  rustleDue,
} from '#lib/components/@Viewer/Scene/desk-menu.ts';
import {
  PAPER_PLANE,
  PEN_HOLDER,
} from '#lib/components/@Viewer/Scene/layout.ts';
import { createPlaneFold } from '#lib/components/@Viewer/Scene/models/plane-fold.ts';
import { introPose } from '#lib/components/@Viewer/Scene/shots.ts';
import {
  type Footprint,
  PILE,
  PILE_FOOTPRINTS,
  SLIDES,
  yawQuaternion,
} from '#lib/components/@Viewer/Scene/staging.ts';
import type { Actor } from '#lib/components/@Viewer/Scene/state.svelte.ts';

const _HOME: Record<Actor, number> = {
  resume: 0,
  sketchbook: 0,
  tablet: 0,
  plane: 0,
};

const _NAV: NavItem[] = [
  { slug: 'index', title: 'Визитка', href: '/', shot: 'intro' },
  { slug: 'cv', title: 'CV', href: '/ru/cv', shot: 'resume' },
  {
    slug: 'services',
    title: 'Услуги',
    href: '/ru/services',
    shot: 'sketchbook',
  },
  {
    slug: 'contacts',
    title: 'Контакты',
    href: '/ru/contacts',
    shot: 'portrait',
  },
];

const _SLID = ['resume', 'sketchbook'] as const;

const _STEPS = [-1, -0.5, 0, 0.5, 1];

const _HOLDER_RADIUS = 3.7;

const _corners = (footprint: Footprint, shift: XYZ, y: number) =>
  _STEPS.flatMap((u) =>
    _STEPS.map(
      (v) =>
        new Vector3(
          footprint.center[0] +
            shift[0] +
            Math.cos(footprint.yaw) * u * footprint.half[0] +
            Math.sin(footprint.yaw) * v * footprint.half[1],
          y,
          footprint.center[1] +
            shift[2] -
            Math.sin(footprint.yaw) * u * footprint.half[0] +
            Math.cos(footprint.yaw) * v * footprint.half[1]
        )
    )
  );

const _gapOf = (points: Vector3[], self: 'pile' | 'plane') =>
  Math.min(...points.map((point) => roomGap(point, self, _HOME)));

const _inside = (footprint: Footprint, shift: XYZ, point: [number, number]) =>
  ((dx, dz) =>
    Math.abs(dx * Math.cos(footprint.yaw) - dz * Math.sin(footprint.yaw)) <=
      footprint.half[0] &&
    Math.abs(dx * Math.sin(footprint.yaw) + dz * Math.cos(footprint.yaw)) <=
      footprint.half[1])(
    point[0] - footprint.center[0] - shift[0],
    point[1] - footprint.center[1] - shift[2]
  );

const source = await Bun.file(
  new URL(
    '../../lib/components/@Viewer/Scene/models/svg/paper-plane.svg',
    import.meta.url
  )
).text();
const dart = createPlaneFold(source).pose(0, [29.7, 21]);
const pivot = deskPivot(dart);

const _rocked = (amount: number) =>
  ((position, quaternion) => (
    rockPlane(pivot, amount * DESK.rock, position, quaternion),
    dart.map((vertex) =>
      new Vector3(...vertex).applyQuaternion(quaternion).add(position)
    )
  ))(
    new Vector3(...PAPER_PLANE.position),
    new Quaternion(...yawQuaternion(PAPER_PLANE.yaw))
  );

describe('пункты меню на столе', () => {
  test('предмет ведёт на страницу своего плана, планшет — никуда', () => {
    const links = deskLinks(_NAV);

    expect(links.resume?.href).toBe('/ru/cv');
    expect(links.sketchbook?.href).toBe('/ru/services');
    expect(links.plane?.href).toBe('/ru/contacts');
    expect(links.tablet).toBeUndefined();
    expect(deskLinks(_NAV.slice(0, 2)).plane).toBeUndefined();
  });

  test('у каждого пункта есть мишень или место и подпись в кадре', () => {
    [
      [1440, 900],
      [1920, 1080],
      [1600, 850],
    ].forEach(({ 0: width, 1: height }) => {
      const pose = introPose({ width: width!, height: height! });
      const camera = new PerspectiveCamera(pose.fov, width! / height!, 1, 2000);
      camera.position.set(...pose.position);
      camera.up.set(...pose.up);
      camera.lookAt(...pose.target);
      camera.updateMatrixWorld();

      (['resume', 'sketchbook', 'plane'] as Actor[]).forEach((actor) => {
        const ndc = new Vector3(...DESK_ANCHORS[actor]!).project(camera);

        expect(Math.abs(ndc.x)).toBeLessThan(0.9);
        expect(ndc.y).toBeGreaterThan(-0.8);
        expect(ndc.y).toBeLessThan(1 - (2 * 72) / height!);
      });
    });
    expect(Object.keys(DESK_BOXES).toSorted()).toEqual(
      PILE.map(({ 0: actor }) => actor).toSorted()
    );
    expect(DESK_PLANE).toBe(PAPER_PLANE);
  });

  test('подпись стоит на свободном столе, а не на предмете стопки', () => {
    _SLID.forEach(
      (actor) =>
        void PILE.forEach(
          ({ 0: other }) =>
            void expect(
              _inside(PILE_FOOTPRINTS[other]!, DESK_SLIDES[other], [
                DESK_ANCHORS[actor]![0],
                DESK_ANCHORS[actor]![2],
              ])
            ).toBe(false)
        )
    );
  });
});

describe('выдвижение из стопки', () => {
  test('ход — вдоль SLIDES, по столу и тише подачи', () => {
    _SLID.forEach((actor) => {
      const slide = DESK_SLIDES[actor];
      const full = SLIDES[actor];

      expect(slide[1]).toBe(0);
      expect(Math.hypot(...slide)).toBeCloseTo(DESK.slide[actor]!, 6);
      expect(slide[0] * full[2] - slide[2] * full[0]).toBeCloseTo(0, 6);
      expect(slide[0] * full[0] + slide[2] * full[2]).toBeGreaterThan(0);
      expect(Math.hypot(...slide)).toBeLessThan(Math.hypot(...full) / 8);
    });
    expect(DESK_SLIDES.tablet).toEqual([0, 0, 0]);
    expect(DESK_SLIDES.plane).toEqual([0, 0, 0]);
  });

  test('слои стопки не пересекаются, выдвинутый предмет держит верхние', () => {
    PILE.slice(1).forEach(
      ({ 0: actor }, i) =>
        void expect(PILE_LEVELS[actor]![0]).toBeGreaterThanOrEqual(
          PILE_LEVELS[PILE[i]![0]]![1]
        )
    );
    _SLID.forEach(
      (actor) =>
        void PILE.slice(
          PILE.findIndex(({ 0: item }) => item === actor) + 1
        ).forEach(
          ({ 0: above }) =>
            void expect(
              _inside(
                PILE_FOOTPRINTS[actor]!,
                DESK_SLIDES[actor],
                PILE_FOOTPRINTS[above]!.center
              )
            ).toBe(true)
        )
    );
  });

  test('выдвинутый предмет не задевает лампу, стакан с инструментами, визитку, чашку и самолётик', () => {
    _SLID.forEach((actor) => {
      const level = PILE_LEVELS[actor]!;
      const at = (shift: XYZ) =>
        _gapOf(
          [level[0], level[1]].flatMap((y) =>
            _corners(PILE_FOOTPRINTS[actor]!, shift, y)
          ),
          'pile'
        );
      const rest = at([0, 0, 0]);
      const out = at(DESK_SLIDES[actor]);
      const overshoot = at(
        DESK_SLIDES[actor].map((value) => value * 1.15) as XYZ
      );

      expect(out).toBeGreaterThan(3);
      expect(overshoot).toBeGreaterThan(3);
      expect(out).toBeGreaterThan(rest - DESK.slide[actor]!);
    });
  });
});

describe('самолётик качается на крыле', () => {
  test('опора — нижняя кромка киля, она стоит на месте', () => {
    expect(pivot[1]).toBeCloseTo(0, 6);
    expect(pivot[2]).toBe(0);

    const position = new Vector3(...PAPER_PLANE.position);
    const quaternion = new Quaternion(...yawQuaternion(PAPER_PLANE.yaw));
    const before = new Vector3(...pivot)
      .applyQuaternion(quaternion)
      .add(position);

    rockPlane(pivot, DESK.rock, position, quaternion);

    expect(
      new Vector3(...pivot)
        .applyQuaternion(quaternion)
        .add(position)
        .distanceTo(before)
    ).toBeLessThan(1e-9);
  });

  test('крыло поднимается, ничего не уходит под стол', () => {
    const rest = _rocked(0);

    [0.25, 0.5, 1, 1.3, 1.6].forEach((amount) => {
      const rocked = _rocked(amount);

      expect(Math.min(...rocked.map(({ y }) => y))).toBeGreaterThan(-1e-6);
      expect(
        Math.max(...rocked.map(({ y }, i) => y - rest[i]!.y))
      ).toBeGreaterThan(0.1 * amount);
    });
    expect(
      Math.max(..._rocked(1).map(({ y }, i) => y - rest[i]!.y))
    ).toBeGreaterThan(0.3);
  });

  test('качаясь, не задевает стакан и не подходит к соседям', () => {
    const rest = _gapOf(_rocked(0), 'plane');
    const toHolder = (amount: number) =>
      Math.min(
        ..._rocked(amount).map(
          ({ x, z }) =>
            Math.hypot(x - PEN_HOLDER.position[0], z - PEN_HOLDER.position[2]) -
            _HOLDER_RADIUS
        )
      );

    [0.5, 1, 1.6].forEach((amount) => {
      expect(_gapOf(_rocked(amount), 'plane')).toBeGreaterThan(rest - 0.4);
      expect(toHolder(amount)).toBeGreaterThan(1);
    });
    expect(toHolder(0) - toHolder(1.6)).toBeLessThan(0.5);
  });
});

describe('шорох и контуры', () => {
  test('шорох — не чаще раза в 0,8 с', () => {
    expect(rustleDue(10, Number.NEGATIVE_INFINITY)).toBe(true);
    expect(rustleDue(10.5, 10)).toBe(false);
    expect(rustleDue(10.79, 10)).toBe(false);
    expect(rustleDue(10.8, 10)).toBe(true);
  });

  test('контур — выпуклая оболочка без внутренних точек', () => {
    const hull = hullOf([
      [0, 0],
      [4, 0],
      [4, 3],
      [0, 3],
      [2, 1],
      [1, 2],
      [2, 0],
      [4, 1.5],
    ]);

    expect(hull.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([
      [0, 0],
      [0, 3],
      [4, 0],
      [4, 3],
    ]);
    expect(hullOf([[1, 1]])).toEqual([[1, 1]]);
  });
});
