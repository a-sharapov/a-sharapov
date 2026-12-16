import { describe, expect, test } from 'bun:test';
import {
  createCadence,
  IDLE_FPS,
  QUIET,
  throttled,
} from '#lib/components/@Viewer/Scene/idle-fps.ts';

var _still = () => ({ ...createCadence(), stationary: true, still: true });

describe('idle frame rate', () => {
  test('a still scene renders at 30 fps on 60, 120 and 144 Hz displays', () =>
    [60, 120, 144].forEach((hz) => {
      const calls: number[] = [];
      const loop = throttled(
        (time) => void calls.push(time),
        _still(),
        () => true
      );
      Array.from({ length: hz * 2 }).forEach(
        (_, i) => void loop((i * 1000) / hz)
      );
      expect(calls.length / 2).toBeGreaterThanOrEqual(IDLE_FPS - 2);
      expect(calls.length / 2).toBeLessThanOrEqual(IDLE_FPS + 0.5);
    }));

  test('only a long, uninterrupted rest reduces the frame rate', () =>
    [60, 120, 144].forEach((hz) => {
      const calls: number[] = [];
      const loop = throttled(
        (time) => void calls.push(time),
        _still(),
        () => true
      );
      Array.from({ length: hz * (QUIET.after / 1000 + 2) }).forEach(
        (_, i) => void loop((i * 1000) / hz)
      );
      const count = (start: number) =>
        calls.filter((t) => t >= start && t < start + 2000).length / 2;
      expect(count(QUIET.after - 2000)).toBeGreaterThanOrEqual(IDLE_FPS - 2);
      expect(count(QUIET.after)).toBeGreaterThanOrEqual(QUIET.fps - 2);
      expect(count(QUIET.after)).toBeLessThanOrEqual(QUIET.fps + 0.5);
    }));

  test('input interrupts a long rest on the very next refresh', () => {
    const calls: number[] = [];
    const state = _still();
    const loop = throttled(
      (time) => void calls.push(time),
      state,
      () => true
    );
    loop(0);
    loop(QUIET.after);
    loop(QUIET.after + 8);
    expect(calls).toHaveLength(2);
    state.inputAt = QUIET.after + 10;
    loop(QUIET.after + 16);
    loop(QUIET.after + 49);
    expect(calls.slice(-2)).toEqual([QUIET.after + 16, QUIET.after + 49]);
  });

  test('moving again restarts the full idle timeout', () => {
    const calls: number[] = [];
    let idle = true;
    const loop = throttled(
      (time) => void calls.push(time),
      _still(),
      () => idle
    );
    loop(0);
    loop(QUIET.after);
    idle = false;
    loop(QUIET.after + 5);
    idle = true;
    loop(QUIET.after + 38);
    expect(calls.slice(-2)).toEqual([QUIET.after + 5, QUIET.after + 38]);
  });

  test('background shadow updates keep the quiet cadence while the camera rests', () => {
    const state = _still();
    const calls: number[] = [];
    const loop = throttled(
      (time) => void calls.push(time),
      state,
      () => true
    );
    loop(0);
    state.still = false;
    loop(QUIET.after - 100);
    loop(QUIET.after - 90);
    loop(QUIET.after);
    loop(QUIET.after + 16);
    loop(QUIET.after + 33);
    expect(state.quiet).toBe(true);
    expect(calls).toHaveLength(4);
    state.stationary = false;
    loop(QUIET.after + 40);
    expect(state.quiet).toBe(false);
    expect(calls.at(-1)).toBe(QUIET.after + 40);
  });

  test('recording keeps one render per 32 ms capture after a long hold', () => {
    const calls: number[] = [];
    const after = QUIET.after;
    const loop = throttled(
      (time) => void calls.push(time),
      _still(),
      () => true
    );
    try {
      QUIET.after = Number.POSITIVE_INFINITY;
      Array.from({ length: 1_000 }).forEach((_, i) => void loop(i * 16));
      expect(calls).toHaveLength(500);
      expect(calls.at(-1)).toBe(499 * 32);
    } finally {
      QUIET.after = after;
    }
  });

  test('a moving scene is not throttled', () => {
    const calls: number[] = [];
    const loop = throttled(
      (time) => void calls.push(time),
      createCadence(),
      () => true
    );
    Array.from({ length: 120 }).forEach((_, i) => void loop((i * 1000) / 120));
    expect(calls.length).toBe(120);
  });

  test('motion right after idle is picked up on the next frame', () => {
    const calls: number[] = [];
    const state = _still();
    const loop = throttled(
      (time) => void calls.push(time),
      state,
      () => true
    );
    Array.from({ length: 60 }).forEach((_, i) => void loop((i * 1000) / 60));
    state.still = false;
    const before = calls.length;
    loop(1001);
    expect(calls.length).toBe(before + 1);
  });
});
