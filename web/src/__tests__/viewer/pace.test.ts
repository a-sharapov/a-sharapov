import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
  BRISK,
  forgetSeen,
  hurries,
  markSeen,
  pacedSeconds,
  wasSeen,
} from '#lib/components/@Viewer/Scene/pace.ts';
import { ACTOR_SECONDS, TOOLS } from '#lib/components/@Viewer/Scene/staging.ts';

class _Element {
  inert: boolean;
  constructor(inert: boolean) {
    this.inert = inert;
  }
  closest() {
    return this.inert ? this : null;
  }
}

class _Key extends Event {
  key: string;
  constructor(key: string) {
    super('keydown');
    this.key = key;
  }
}

var _GLOBALS = { Element: _Element, KeyboardEvent: _Key };
var _kept = Object.fromEntries(
  Object.keys(_GLOBALS).map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name),
  ])
);

beforeAll(() => void Object.assign(globalThis, _GLOBALS));
afterAll(() =>
  Object.entries(_kept).forEach(
    ({ 0: name, 1: descriptor }) =>
      void (descriptor
        ? Object.defineProperty(globalThis, name, descriptor)
        : Reflect.deleteProperty(globalThis, name))
  )
);

var _click = (target: unknown) =>
  Object.defineProperty(new Event('click'), 'target', { value: target });

describe('темп переходов', () => {
  test('повторный переход короче на 30–40 %', () => {
    expect(BRISK).toBeGreaterThanOrEqual(0.6);
    expect(BRISK).toBeLessThanOrEqual(0.7);
    expect(pacedSeconds(2, false)).toBe(2);
    expect(pacedSeconds(2, true)).toBeCloseTo(2 * BRISK, 9);
  });

  test('страница считается виденной после показа, адрес — без хвостового слэша', () => {
    forgetSeen();
    expect(wasSeen('/ru/cv')).toBe(false);
    markSeen('/ru/cv/');
    expect(wasSeen('/ru/cv')).toBe(true);
    expect(wasSeen('/ru/services')).toBe(false);
    markSeen('/');
    expect(wasSeen('/')).toBe(true);
    forgetSeen();
    expect(wasSeen('/')).toBe(false);
  });

  test('на ускоренном переносе инструмент ложится не быстрее 0,55 с', () =>
    (['pen', 'pencil', 'stylus'] as const).forEach(
      (tool) =>
        void ((span, seconds) =>
          seconds.forEach(
            (value) =>
              void expect(pacedSeconds(value, true) * span).toBeGreaterThan(
                0.55
              )
          ))(
          TOOLS[tool].window[1] - TOOLS[tool].window[0],
          ACTOR_SECONDS[TOOLS[tool].actor]!
        )
    ));

  test('текст сразу показывают Esc и клик мимо ссылок и полей', () => {
    expect(hurries(new _Key('Escape'))).toBe(true);
    expect(hurries(new _Key('Enter'))).toBe(false);
    expect(hurries(_click(new _Element(false)))).toBe(true);
    expect(hurries(_click(new _Element(true)))).toBe(false);
    expect(hurries(_click(null))).toBe(true);
  });
});
