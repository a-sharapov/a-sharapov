import { describe, expect, test } from 'bun:test';
import { tiltOf } from '../client/tilt.ts';

describe('параллакс бумажных слоёв', () => {
  test('в центре листа слои стоят на месте', () =>
    void expect(tiltOf(500, 100, 800)).toBe(0));

  test('слои сдвигаются навстречу курсору и не дальше единицы', () => {
    expect(tiltOf(100, 100, 800)).toBe(1);
    expect(tiltOf(900, 100, 800)).toBe(-1);
    expect(tiltOf(5000, 100, 800)).toBe(-1);
    expect(tiltOf(-5000, 100, 800)).toBe(1);
  });

  test('лист без размера сдвига не даёт', () =>
    void expect(tiltOf(10, 0, 0)).toBe(0));
});
