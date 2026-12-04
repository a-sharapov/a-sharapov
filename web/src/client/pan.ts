import { onPageSwap } from './router.svelte.ts';

var _INNER = '#content .sheet, #content .sheet > .page';

var _edges = (above: boolean, below: boolean): string =>
  [above ? 'above' : '', below ? 'below' : ''].filter(Boolean).join(' ');

var _set = (node: Element, name: string, value: string): void =>
  void (value ? node.setAttribute(name, value) : node.removeAttribute(name));

var _scrolls = (node: HTMLElement): boolean =>
  /auto|scroll/.test(getComputedStyle(node).overflowY);

var _inner = (node: HTMLElement): void =>
  _set(
    node,
    'data-more',
    _scrolls(node)
      ? _edges(
          node.scrollTop > 1,
          node.scrollTop < node.scrollHeight - node.clientHeight - 1
        )
      : ''
  );

var _mark = (): void =>
  ((root) =>
    void (_set(
      root,
      'data-pan',
      _edges(
        window.scrollY > 1,
        window.scrollY < root.scrollHeight - window.innerHeight - 1
      )
    ),
    document.querySelectorAll<HTMLElement>(_INNER).forEach(_inner)))(
    document.documentElement
  );

var _watch = (observer: ResizeObserver): void =>
  void (observer.disconnect(),
  observer.observe(document.body),
  document
    .querySelectorAll<HTMLElement>(_INNER)
    .forEach((node) => void observer.observe(node)),
  _mark());

export var watchPan = (): void =>
  ((observer) =>
    void (addEventListener('scroll', _mark, { passive: true, capture: true }),
    addEventListener('resize', _mark),
    new MutationObserver(_mark).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-scene'],
    }),
    onPageSwap(() => _watch(observer)),
    _watch(observer)))(new ResizeObserver(_mark));
