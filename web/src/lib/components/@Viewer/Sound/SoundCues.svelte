<script lang="ts">
  import { useTask, useThrelte } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { type Object3D, Vector3 } from 'three';
  import {
    distanceGain,
    panOf,
    planeVoice,
    rustleActivity,
  } from '#lib/components/@UX/Sound/cues.ts';
  import sound, { type SoundFrame } from '#lib/components/@UX/Sound/engine.ts';
  import type { Cue } from '#lib/components/@UX/Sound/voices.ts';
  import { planeFold } from '../Scene/flight';
  import { movers } from '../Scene/movers';
  import { rig } from '../Scene/state.svelte';
  import { THROW } from '../Scene/timing';
  import { LAMP_LIGHT } from '../Scene/volumetric';
  import { CARRIED, type Carried, cardCues, carriedCues, coverRustle } from './choreography';

  const { scene, camera } = useThrelte();

  const plane = {
    local: new Vector3(),
    seen: false,
    airborne: false,
    speed: 0,
    thrown: rig.thrown,
    unfold: planeFold.unfold,
  };

  const last = {
    flip: rig.card.flip,
    clicks: rig.lamp.clicks,
    rattle: rig.rattle,
    actors: { ...rig.actors },
  };

  const frame: SoundFrame = {
    delta: 0,
    whoosh: { gain: 0, frequency: 400, q: 1, flutter: 0, pan: 0 },
    rustle: { activity: 0, pan: 0 },
    lamp: { power: 0, pan: 0, gain: 1 },
  };

  const objects = new Map<string, Object3D>();
  const _object = (name: string) =>
    objects.get(name) ??
    ((object) => (object && objects.set(name, object), object))(scene.getObjectByName(name));

  const _ndc = new Vector3();
  const _world = new Vector3();

  const _pan = (position: Vector3) => panOf(_ndc.copy(position).project(camera.current).x);

  const _play = (cue: Cue, position: Vector3, gain = 1, after = 0) =>
    sound.play(
      cue,
      {
        pan: _pan(position),
        gain: gain * distanceGain(camera.current.position.distanceTo(position)),
      },
      after
    );

  const _carried = (name: Carried) =>
    ((previous, next) =>
      void (previous !== next &&
        sound.active &&
        carriedCues(
          name,
          previous,
          next,
          (cue, gain, tool) =>
            _play(cue, (tool ? movers[`tool-${tool}`] : movers[`actor-${name}`]).position, gain),
          CARRIED.some((other) => other !== name && rig.actors[other] > 0)
        ),
      (last.actors[name] = next)))(last.actors[name], rig.actors[name]);

  const _plane = (delta: number) =>
    ((object) =>
      void (
        object &&
        ((plane.speed =
          plane.seen && planeFold.airborne && plane.airborne
            ? plane.thrown < THROW.away && rig.thrown >= THROW.away
              ? plane.speed
              : plane.local.distanceTo(object.position) / Math.max(delta, 1e-3)
            : 0),
        (plane.thrown = rig.thrown),
        plane.local.copy(object.position),
        plane.seen &&
          plane.airborne !== planeFold.airborne &&
          sound.active &&
          _play(planeFold.airborne ? 'planeLaunch' : 'planePat', movers['actor-plane'].position),
        (plane.seen = true),
        (plane.airborne = planeFold.airborne))
      ))(_object('actor-plane'));

  const _props = () =>
    void (last.flip !== rig.card.flip &&
      sound.active &&
      cardCues(last.flip, rig.card.flip, (cue, gain) => _play(cue, movers.card.position, gain)),
    (last.flip = rig.card.flip),
    rig.rattle > last.rattle &&
      sound.active &&
      (_play('clink', movers.penHolder.position, 0.79),
      _play('clink', movers.penHolder.position, 0.46, 0.11)),
    (last.rattle = rig.rattle),
    rig.lamp.clicks > last.clicks &&
      sound.active &&
      ((button) => button && _play('click', button.getWorldPosition(_world)))(
        _object('lampButton')
      ),
    (last.clicks = rig.lamp.clicks));

  const _hum = () =>
    ((bulb) =>
      Object.assign(
        frame.lamp,
        { power: bulb ? rig.lamp.power : 0 },
        bulb &&
          ((position) => ({
            pan: _pan(position),
            gain: distanceGain(camera.current.position.distanceTo(position)),
          }))(bulb.getWorldPosition(_world))
      ))(_object(LAMP_LIGHT));

  const _motion = (delta: number) => {
    const position = movers['actor-plane'].position;
    const pan = _pan(position);
    const fold = rustleActivity((planeFold.unfold - plane.unfold) / Math.max(delta, 1e-3), 1.2);
    const cover = coverRustle(last.actors.sketchbook, rig.actors.sketchbook, delta);
    Object.assign(frame.whoosh, planeVoice(plane.speed), { pan });
    frame.whoosh.gain *= distanceGain(camera.current.position.distanceTo(position));
    frame.delta = delta;
    frame.rustle.activity = Math.max(fold, cover);
    frame.rustle.pan = fold >= cover ? pan : _pan(movers['actor-sketchbook'].position);
    _hum();
    sound.frame(frame);
  };

  useTask(
    'sound-cues',
    (delta) =>
      void (_plane(delta),
      _props(),
      sound.active && _motion(delta),
      (plane.unfold = planeFold.unfold),
      CARRIED.forEach(_carried)),
    { after: ['movers', 'actor-plane'], autoInvalidate: false }
  );

  onDestroy(sound.stop);
</script>
