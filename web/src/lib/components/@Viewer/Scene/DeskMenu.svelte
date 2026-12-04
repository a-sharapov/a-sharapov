<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import type { IntersectionEvent } from '@threlte/extras';
  import { onDestroy } from 'svelte';
  import { Spring } from 'svelte/motion';
  import {
    BoxGeometry,
    BufferGeometry,
    DoubleSide,
    Float32BufferAttribute,
    Mesh,
    MeshBasicMaterial,
    type Object3D,
    Raycaster,
    Vector2,
    Vector3,
  } from 'three';
  import { distanceGain, panOf } from '#lib/components/@UX/Sound/cues.ts';
  import sound from '#lib/components/@UX/Sound/engine.ts';
  import {
    DESK,
    DESK_ANCHORS,
    DESK_BOXES,
    DESK_PLANE,
    DESK_SLIDES,
    type DeskLinks,
    hullOf,
    rustleDue,
    thinOf,
  } from './desk-menu';
  import { createPlaneFold } from './models/plane-fold';
  import source from './models/svg/paper-plane.svg?raw';
  import { ACTOR_SHOTS, carryTravel, PILE, SLIDE_SHARE } from './staging';
  import { ACTORS, type Actor, rig, viewer } from './state.svelte';

  interface IDeskMenu {
    links: DeskLinks;
    active: boolean;
    held: boolean;
    reducedMotion: boolean;
    onpick: (href: string) => void;
  }

  let { links, active, held, reducedMotion, onpick }: IDeskMenu = $props();

  const { camera, size, scene, dom } = useThrelte();

  const _SETTLED = 1e-4;
  const _SCREENS = ['penHolder', 'cardSpot', 'card'];

  const side = new MeshBasicMaterial({ side: DoubleSide });

  const _spot = (actor: Actor, geometry: BufferGeometry, position: number[], yaw: number) =>
    ((mesh) => (
      (mesh.name = `deskSpot-${actor}`),
      (mesh.visible = false),
      (mesh.userData.spot = actor),
      mesh.position.fromArray(position),
      (mesh.rotation.y = yaw),
      mesh
    ))(new Mesh(geometry, side));

  const spots = [
    ...(Object.keys(DESK_BOXES) as Actor[]).map((actor) =>
      ((box) => _spot(actor, new BoxGeometry(...box.size), box.position, box.yaw))(
        DESK_BOXES[actor]!
      )
    ),
    _spot(
      'plane',
      ((fold) =>
        new BufferGeometry()
          .setAttribute('position', new Float32BufferAttribute(fold.pose(0, [29.7, 21]).flat(), 3))
          .setIndex(fold.triangles.flat()))(createPlaneFold(source)),
      DESK_PLANE.position,
      DESK_PLANE.yaw
    ),
  ];

  const springs: Record<Actor, Spring<number>> = {
    resume: new Spring(0, { stiffness: 0.1, damping: 0.55 }),
    sketchbook: new Spring(0, { stiffness: 0.1, damping: 0.55 }),
    tablet: new Spring(0, { stiffness: 0.1, damping: 0.55 }),
    plane: new Spring(0, { stiffness: 0.14, damping: 0.2 }),
  };

  let over = $state<Actor | null>(null);
  let picked = $state<Actor | null>(null);
  let pickedAt = 0;
  let rustled = Number.NEGATIVE_INFINITY;

  $effect(
    () =>
      void ACTORS.forEach(
        (actor) =>
          void (springs[actor].target =
            !reducedMotion && (over === actor || picked === actor) ? 1 : 0)
      )
  );

  const raycaster = new Raycaster();
  const pointer = { at: new Vector2(), inside: false, moved: false };
  const screens = new Map<string, Object3D>();
  const _point = new Vector3();
  const _slide = new Vector3();

  const _screen = (name: string) =>
    screens.get(name) ??
    ((object) => (object && screens.set(name, object), object))(scene.getObjectByName(name));

  const _calm = () => ACTORS.every((actor) => rig.actors[actor] === 0);

  const _enabled = () =>
    active &&
    viewer.phase === 'settled' &&
    rig.card.flip === 0 &&
    rig.thrown < 0 &&
    rig.landed &&
    _calm();

  const _cursor = (on: boolean) =>
    ((value) =>
      void (document.body.style.cursor === value || (document.body.style.cursor = value)))(
      on || held ? 'pointer' : ''
    );

  const _project = (actor: Actor) =>
    ((anchor) =>
      void (
        anchor &&
        (_point
          .set(...anchor)
          .addScaledVector(_slide.set(...DESK_SLIDES[actor]), rig.nudge[actor])
          .project(camera.current),
        Object.assign(viewer.desk, {
          x: ((_point.x + 1) / 2) * size.current.width,
          y: ((1 - _point.y) / 2) * size.current.height,
        }))
      ))(DESK_ANCHORS[actor]);

  const _rustle = (actor: Actor, now: number) =>
    void (
      sound.active &&
      rustleDue(now, rustled) &&
      ((rustled = now),
      _point.set(...(DESK_ANCHORS[actor] ?? [0, 0, 0])),
      sound.play('paperLift', {
        gain: DESK.gain * distanceGain(camera.current.position.distanceTo(_point)),
        pan: panOf(_point.project(camera.current).x),
      }))
    );

  const _enter = (actor: Actor) =>
    void ((over = actor),
    _project(actor),
    Object.assign(viewer.desk, { on: true, actor }),
    _cursor(true),
    _rustle(actor, performance.now() / 1000));

  const _leave = () => void ((over = null), (viewer.desk.on = false), _cursor(false));

  const _targets = () => [
    ...spots,
    ..._SCREENS.flatMap((name) => ((object) => (object ? [object] : []))(_screen(name))),
  ];

  const _under = (): Actor | null => (
    raycaster.setFromCamera(pointer.at, camera.current),
    ((spot) => (spot && links[spot] ? spot : null))(
      raycaster.intersectObjects(_targets(), true)[0]?.object.userData.spot as Actor | undefined
    )
  );

  const _scan = () =>
    ((next) => void (next === over || (next === null ? _leave() : _enter(next))))(
      pointer.inside && _enabled() ? _under() : null
    );

  const _onMove = (event: PointerEvent) =>
    void (pointer.at.set(
      (event.offsetX / Math.max(1, size.current.width)) * 2 - 1,
      1 - (event.offsetY / Math.max(1, size.current.height)) * 2
    ),
    (pointer.inside = true),
    (pointer.moved = true));

  const _onLeave = () => void ((pointer.inside = false), (pointer.moved = true));

  $effect(() => {
    dom.addEventListener('pointermove', _onMove, { passive: true });
    dom.addEventListener('pointerdown', _onMove, { passive: true });
    dom.addEventListener('pointerleave', _onLeave);
    return () => {
      dom.removeEventListener('pointermove', _onMove);
      dom.removeEventListener('pointerdown', _onMove);
      dom.removeEventListener('pointerleave', _onLeave);
    };
  });

  const select = (event: IntersectionEvent<MouseEvent>) =>
    void (
      event.nativeEvent !== rig.click &&
      over !== null &&
      _enabled() &&
      ((actor, link) =>
        void (
          link &&
          ((rig.click = event.nativeEvent),
          event.stopPropagation(),
          (picked = actor),
          (pickedAt = performance.now()),
          _leave(),
          onpick(link.href))
        ))(over, links[over])
    );

  const _released = (actor: Actor, now: number) =>
    carryTravel(actor, rig.actors[actor]) >= SLIDE_SHARE || now - pickedAt > DESK.hold * 1000;

  useTask('desk-menu', () => {
    void ((pointer.moved || over !== null || !rig.still) && _scan());
    pointer.moved = false;
    void (picked !== null && _released(picked, performance.now()) && (picked = null));
    ACTORS.forEach(
      (actor) =>
        void (rig.nudge[actor] = ((value) => (value < _SETTLED ? 0 : value))(
          springs[actor].current
        ))
    );
    void (over !== null && (_project(over), _cursor(true)));
  });

  const _pixel = (point: Vector3, width: number, height: number): [number, number] => [
    ((point.x + 1) / 2) * width,
    ((1 - point.y) / 2) * height,
  ];

  const _mesh = (object: Object3D | undefined) =>
    ((object as Mesh | undefined)?.isMesh ? object : object?.children[0]) as Mesh | undefined;

  const _outline = (mesh: Mesh | undefined, width: number, height: number) =>
    mesh
      ? ((position) =>
          thinOf(
            hullOf(
              Array.from({ length: position.count }, (_, i) =>
                _pixel(
                  new Vector3()
                    .fromBufferAttribute(position, i)
                    .applyMatrix4(mesh.matrixWorld)
                    .project(camera.current),
                  width,
                  height
                )
              )
            )
          ))(mesh.geometry.getAttribute('position'))
      : [];

  const _distance = (object: Object3D | undefined) =>
    object ? camera.current.position.distanceTo(object.getWorldPosition(new Vector3())) : 0;

  const _layer = (name: string) =>
    ((level) => (level < 0 ? PILE.length : level))(
      PILE.findIndex(({ 0: actor }) => actor === name)
    );

  const measure = () =>
    ((width, height) =>
      [
        ...spots.map((object) => ({
          name: object.userData.spot as string,
          object: _mesh(object),
        })),
        { name: 'penHolder', object: _mesh(_screen('penHolder')) },
      ]
        .toSorted(
          (a, b) => _layer(a.name) - _layer(b.name) || _distance(b.object) - _distance(a.object)
        )
        .map(({ name, object }) => ({
          name,
          ...((shot) => (shot ? { shot } : {}))(ACTOR_SHOTS[name as Actor]),
          points: _outline(object, width, height),
          ...((anchor) =>
            anchor
              ? {
                  label: _pixel(new Vector3(...anchor).project(camera.current), width, height),
                }
              : {})(DESK_ANCHORS[name as Actor]),
        })))(size.current.width, size.current.height);

  void (
    import.meta.env.DEV &&
    Object.assign((window as unknown as { __asDebug?: object }).__asDebug ?? {}, {
      desk: measure,
    })
  );

  onDestroy(() => {
    void (over !== null && _cursor(false));
    viewer.desk.on = false;
    ACTORS.forEach((actor) => void (rig.nudge[actor] = 0));
    [side, ...spots.map(({ geometry }) => geometry)].forEach((_) => void _.dispose());
  });
</script>

{#each spots as spot (spot.name)}
  <T is={spot} onclick={select} />
{/each}
