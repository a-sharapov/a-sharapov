import { onDestroy } from 'svelte';
import { SHOTS } from '#lib/common/constants.ts';
import type { Shot } from '#lib/common/types.ts';

export type NavigationType = 'link' | 'popstate' | 'goto';

type Target = { url: URL };

export type BeforeNavigate = {
  from: Target;
  to: Target | null;
  type: NavigationType;
  willUnload: boolean;
  event?: Event;
  cancel: () => void;
};

export type OnNavigate = { from: Target; to: Target; type: NavigationType };

export type AfterNavigate = {
  from: Target | null;
  to: Target;
  type: NavigationType | 'enter';
};

type PageData = { shot: Shot; slug: string; missing: boolean };

type Hooks = {
  before: Set<(navigation: BeforeNavigate) => void>;
  on: Set<(navigation: OnNavigate) => unknown>;
  after: Set<(navigation: AfterNavigate) => void>;
};

type Loaded = { url: URL; html: string };

type Visit = {
  url: URL;
  type: NavigationType;
  event?: Event;
  replace?: boolean;
  scroll?: number;
};

var _PAGE_HEAD = [
  'meta[name="description"]',
  'meta[name="keywords"]',
  'meta[name="robots"]',
  'meta[property^="og:"]',
  'meta[property^="profile:"]',
  'meta[name^="twitter:"]',
  'link[rel="canonical"]',
  'link[rel="alternate"]',
  'script[type="application/ld+json"]',
].join(', ');

var _SKIP_PREFIXES = ['/manager', '/_cms/', '/media/'];

var _FILE = /\.[a-z0-9]+$/i;

var _PRELOAD_MS = 30_000;

var _HOVER_MS = 60;

var _hooks: Hooks = { before: new Set(), on: new Set(), after: new Set() };

var _preloaded = new Map<string, { at: number; page: Promise<Loaded> }>();

var _visit = { token: 0, pending: false };

var _readShot = (value: string | undefined): Shot =>
  SHOTS.includes(value as Shot) ? (value as Shot) : 'intro';

var _readPage = (root: ParentNode): PageData =>
  ((main) => ({
    shot: _readShot(main?.dataset.shot),
    slug: main?.dataset.slug ?? '',
    missing: main?.dataset.status === '404',
  }))(root.querySelector<HTMLElement>('#content'));

export var route = $state({
  url: new URL(location.href),
  data: _readPage(document),
});

var _register =
  <T>(set: Set<T>) =>
  (callback: T): void =>
    void (set.add(callback), onDestroy(() => void set.delete(callback)));

export var beforeNavigate = _register(_hooks.before);

export var onNavigate = _register(_hooks.on);

export var afterNavigate = _register(_hooks.after);

export var onPageSwap = (
  callback: (navigation: AfterNavigate) => void
): (() => void) => (
  _hooks.after.add(callback), () => void _hooks.after.delete(callback)
);

var _key = (url: URL): string => url.pathname + url.search;

var _fetchPage = (url: URL): Promise<Loaded> =>
  fetch(url, {
    headers: { accept: 'text/html' },
    credentials: 'same-origin',
  }).then((response) =>
    response.status < 500 &&
    (response.headers.get('content-type') ?? '').includes('text/html')
      ? response
          .text()
          .then((html) => ({ url: new URL(response.url || url.href), html }))
      : Promise.reject(new Error(`${response.status}`))
  );

var _load = (url: URL): Promise<Loaded> =>
  ((cached) =>
    cached && performance.now() - cached.at < _PRELOAD_MS
      ? (_preloaded.delete(_key(url)), cached.page)
      : _fetchPage(url))(_preloaded.get(_key(url)));

var _preload = (url: URL): void =>
  void (
    _preloaded.has(_key(url)) ||
    ((page) =>
      void (_preloaded.set(_key(url), { at: performance.now(), page }),
      page.catch(() => _preloaded.delete(_key(url)))))(_fetchPage(url))
  );

var _routable = (anchor: HTMLAnchorElement): URL | null =>
  ((url) =>
    url.origin === location.origin &&
    !anchor.target &&
    !anchor.hasAttribute('download') &&
    !anchor.hasAttribute('data-reload') &&
    !(
      anchor.relList.contains('external') ||
      anchor.relList.contains('noreferrer')
    ) &&
    !_SKIP_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) &&
    !_FILE.test(url.pathname) &&
    !(
      url.pathname === location.pathname &&
      url.search === location.search &&
      url.hash
    )
      ? url
      : null)(new URL(anchor.href, location.href));

var _anchorOf = (event: Event): HTMLAnchorElement | null =>
  event.target instanceof Element
    ? event.target.closest<HTMLAnchorElement>('a[href]')
    : null;

var _syncHead = (next: Document): void =>
  void ((document.title = next.title),
  document.head
    .querySelectorAll(_PAGE_HEAD)
    .forEach((node) => void node.remove()),
  document.head.append(
    ...[...next.head.querySelectorAll(_PAGE_HEAD)].map((node) =>
      document.importNode(node, true)
    )
  ),
  next.head
    .querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
    .forEach(
      (link) =>
        void (
          document.head.querySelector(
            `link[rel="stylesheet"][href="${CSS.escape(link.getAttribute('href') ?? '')}"]`
          ) || document.head.append(document.importNode(link, true))
        )
    ),
  next.head
    .querySelectorAll<HTMLStyleElement>('style[data-cms-form]')
    .forEach(
      (style) =>
        void (
          document.head.querySelector('style[data-cms-form]') ||
          document.head.append(document.importNode(style, true))
        )
    ),
  next.querySelectorAll<HTMLScriptElement>('script[src]').forEach(
    (script) =>
      void (
        document.querySelector(
          `script[src="${CSS.escape(script.getAttribute('src') ?? '')}"]`
        ) ||
        document.head.append(
          Object.assign(document.createElement('script'), {
            type: script.type,
            src: script.src,
          })
        )
      )
  ));

var _announce = (title: string): void =>
  ((node) =>
    void (node ||
      document.body.append(
        Object.assign(document.createElement('div'), {
          id: 'route-announcer',
          className: 'sr-only',
        })
      ),
    document
      .getElementById('route-announcer')
      ?.setAttribute('aria-live', 'assertive'),
    ((target) => void (target && (target.textContent = title)))(
      document.getElementById('route-announcer')
    )))(document.getElementById('route-announcer'));

var _BAR_SPACE = /^html \{ margin-top: \d+px !important/;

var _runBar = (script: HTMLScriptElement): void =>
  ((runner) =>
    void ((runner.dataset.eileBar = script.dataset.eileBar ?? ''),
    (runner.text = script.text),
    document.body.append(runner)))(document.createElement('script'));

var _syncBar = (next: Document): void =>
  ((script) =>
    void (
      script &&
      (document
        .querySelectorAll('eile-bar, script[data-eile-bar]')
        .forEach((node) => void node.remove()),
      document.head
        .querySelectorAll('style')
        .forEach(
          (node) =>
            void (_BAR_SPACE.test(node.textContent ?? '') && node.remove())
        ),
      _runBar(script))
    ))(next.querySelector<HTMLScriptElement>('script[data-eile-bar]'));

var _swap = (next: Document): boolean =>
  ((current, incoming) =>
    current && incoming
      ? (current.replaceWith(document.adoptNode(incoming)),
        _syncHead(next),
        _syncBar(next),
        true)
      : false)(
    document.getElementById('content'),
    next.getElementById('content')
  );

var _scroll = (visit: Visit, url: URL): void =>
  visit.scroll !== undefined
    ? scrollTo(0, visit.scroll)
    : url.hash
      ? document
          .getElementById(decodeURIComponent(url.hash.slice(1)))
          ?.scrollIntoView()
      : scrollTo(0, 0);

var _refocus = (): void =>
  ((active) =>
    void (
      (!active || active === document.body || !active.isConnected) &&
      document.getElementById('content')?.focus({ preventScroll: true })
    ))(document.activeElement);

var _record = (visit: Visit, url: URL): void =>
  visit.type === 'popstate'
    ? undefined
    : (history.replaceState({ ...history.state, scroll: scrollY }, ''),
      visit.replace
        ? history.replaceState({ scroll: 0 }, '', url)
        : history.pushState({ scroll: 0 }, '', url));

var _settle = (visit: Visit, from: URL, loaded: Loaded): void =>
  ((next) =>
    _swap(next)
      ? (_record(visit, loaded.url),
        Object.assign(route, { url: loaded.url, data: _readPage(document) }),
        _scroll(visit, loaded.url),
        _refocus(),
        _announce(next.title),
        _hooks.after.forEach(
          (callback) =>
            void callback({
              from: { url: from },
              to: { url: loaded.url },
              type: visit.type,
            })
        ))
      : location.assign(loaded.url))(
    new DOMParser().parseFromString(loaded.html, 'text/html')
  );

var _navigate = (visit: Visit): Promise<void> =>
  ((token, from, state) => (
    _hooks.before.forEach(
      (callback) =>
        void callback({
          from: { url: from },
          to: { url: visit.url },
          type: visit.type,
          willUnload: false,
          event: visit.event,
          cancel: () => void (state.cancelled = true),
        })
    ),
    (_visit.pending = !state.cancelled),
    state.cancelled
      ? Promise.resolve()
      : _load(visit.url)
          .then((loaded) =>
            Promise.all(
              [..._hooks.on].map((callback) =>
                callback({
                  from: { url: from },
                  to: { url: loaded.url },
                  type: visit.type,
                })
              )
            ).then(() => loaded)
          )
          .then(
            (loaded) =>
              void (token === _visit.token && _settle(visit, from, loaded)),
            () => void (token === _visit.token && location.assign(visit.url))
          )
          .finally(
            () => void (token === _visit.token && (_visit.pending = false))
          )
  ))(++_visit.token, route.url, { cancelled: false });

export var goto = (
  href: string,
  options: { replaceState?: boolean } = {}
): Promise<void> =>
  _navigate({
    url: new URL(href, location.href),
    type: 'goto',
    replace: options.replaceState,
  });

var _onClick = (event: MouseEvent): void =>
  ((anchor) =>
    ((url) =>
      void (
        url &&
        !event.defaultPrevented &&
        event.button === 0 &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
        (event.preventDefault(), _navigate({ url, type: 'link', event }))
      ))(anchor && _routable(anchor)))(_anchorOf(event));

var _hover = { timer: 0 as ReturnType<typeof setTimeout> | 0 };

var _onHover = (event: Event): void =>
  ((anchor) =>
    void (clearTimeout(_hover.timer),
    anchor &&
      ((url) =>
        void (
          url &&
          _key(url) !== _key(route.url) &&
          (_hover.timer = setTimeout(() => _preload(url), _HOVER_MS))
        ))(_routable(anchor))))(_anchorOf(event));

var _onPop = (event: PopStateEvent): void =>
  void (!_visit.pending && _key(new URL(location.href)) === _key(route.url)
    ? undefined
    : _navigate({
        url: new URL(location.href),
        type: 'popstate',
        scroll: (event.state as { scroll?: number } | null)?.scroll,
      }));

export var startRouter = (): void =>
  void ((history.scrollRestoration = 'manual'),
  history.replaceState({ ...history.state, scroll: scrollY }, ''),
  document.addEventListener('click', _onClick),
  document.addEventListener('mouseover', _onHover),
  document.addEventListener('focusin', _onHover),
  addEventListener('popstate', _onPop),
  addEventListener('pagehide', () =>
    history.replaceState({ ...history.state, scroll: scrollY }, '')
  ));
