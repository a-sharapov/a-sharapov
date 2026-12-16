import { describe, expect, test } from 'bun:test';
import { createPagePreloader, pageKey } from '../../client/preload';

var _page = new URL('https://example.org/ru/services');
var _age = 30_000;

describe('page preloading', () => {
  test('a visit consumes the pending request for the same path and query', async () => {
    let count = 0;
    const cache = createPagePreloader(() => Promise.resolve(++count), _age);
    cache.preload(_page);
    cache.preload(new URL('#intro', _page));
    expect(count).toBe(1);
    expect(await cache.take(_page)).toBe(1);
    expect(await cache.take(_page)).toBe(2);
    expect(pageKey(new URL('?page=1#title', _page))).toBe(
      '/ru/services?page=1'
    );
  });

  test('a delayed expiry timer never serves a stale response or blocks fresh hover', async () => {
    let clock = 0;
    let count = 0;
    const cache = createPagePreloader(
      () => Promise.resolve(++count),
      _age,
      () => clock
    );
    cache.preload(_page);
    clock = _age;
    cache.preload(_page);
    expect(count).toBe(2);
    expect(await cache.take(_page)).toBe(2);
    cache.preload(_page);
    clock += _age;
    expect(await cache.take(_page)).toBe(4);
  });

  test('a failed request can be retried', async () => {
    let count = 0;
    const cache = createPagePreloader(
      () =>
        ++count === 1
          ? Promise.reject(new Error('offline'))
          : Promise.resolve('ok'),
      _age
    );
    cache.preload(_page);
    await Promise.resolve();
    expect(await cache.take(_page)).toBe('ok');
    expect(count).toBe(2);
  });

  test('an old failure cannot evict the replacement request', async () => {
    let clock = 0;
    const failed = Promise.withResolvers<string>();
    let count = 0;
    const cache = createPagePreloader(
      () => (++count === 1 ? failed.promise : Promise.resolve('new')),
      _age,
      () => clock
    );
    cache.preload(_page);
    clock += _age;
    cache.preload(_page);
    failed.reject(new Error('timeout'));
    await Promise.resolve();
    expect(await cache.take(_page)).toBe('new');
    expect(count).toBe(2);
  });
});
