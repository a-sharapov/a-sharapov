import { SCENE_MEDIA } from '#lib/common/constants.ts';
import type { SceneMode, Theme } from '#lib/common/types.ts';

export type ChromePart = 'header' | 'footer';

type Flip = Record<ChromePart, number>;

type Spot = 'intro' | 'tablet' | 'page';

export var CHROME_FLIP: {
  '3d': Record<Theme, Record<Spot, Flip>>;
  video: Record<Theme, Flip>;
  fade: number;
  wait: number;
} = {
  '3d': {
    dark: {
      intro: { header: 800, footer: 520 },
      tablet: { header: 480, footer: 590 },
      page: { header: 730, footer: 720 },
    },
    light: {
      intro: { header: 900, footer: 1160 },
      tablet: { header: 1190, footer: 1070 },
      page: { header: 985, footer: 995 },
    },
  },
  video: {
    dark: { header: 225, footer: 225 },
    light: { header: 275, footer: 275 },
  },
  fade: 0,
  wait: 2500,
};

var _SPOTS: Record<string, Spot> = { intro: 'intro', tablet: 'tablet' };

export var flipAt = (
  scene: SceneMode,
  theme: Theme,
  shot: string,
  part: ChromePart
): number =>
  scene === 'video'
    ? CHROME_FLIP.video[theme][part]
    : CHROME_FLIP['3d'][theme][_SPOTS[shot] ?? 'page'][part];

var _KEYS = ['--text', '--muted', '--focus-ring', '--focus-halo'];

var _PARTS: ChromePart[] = ['header', 'footer'];

var _SELECTORS: Record<ChromePart, string> = {
  header: 'header.chrome',
  footer: 'footer.colophon',
};

var _LIVE = ['moving', 'settled', 'leaving'];

var _SCENES: Record<string, SceneMode> = { '': '3d', video: 'video' };

var _noop = (): void => undefined;

var _state = {
  shown: {} as Partial<Record<ChromePart, Theme>>,
  seen: new Map<Theme, string[]>(),
  timers: new Set<ReturnType<typeof setTimeout>>(),
  stopWait: _noop,
};

var _later = (run: () => void, ms: number): void =>
  void _state.timers.add(setTimeout(run, ms));

var _clear = (): void =>
  void (_state.timers.forEach((timer) => void clearTimeout(timer)),
  _state.timers.clear(),
  _state.stopWait());

var _node = (part: ChromePart) =>
  document.querySelector<HTMLElement>(_SELECTORS[part]);

var _read = (): string[] =>
  ((style) => _KEYS.map((key) => style.getPropertyValue(key)))(
    getComputedStyle(document.documentElement)
  );

var _scene = (): SceneMode | null =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  !matchMedia(SCENE_MEDIA).matches ||
  !_LIVE.includes(
    document.querySelector('.viewer')?.getAttribute('data-phase') ?? ''
  )
    ? null
    : (_SCENES[document.documentElement.dataset.scene ?? ''] ?? null);

var _shot = (): string =>
  document.getElementById('content')?.dataset.shot ?? '';

var _hold = (node: HTMLElement, values: string[]): boolean => (
  node.style.setProperty('--chrome-fade', '0s'),
  _KEYS.forEach(
    (key, index) => void node.style.setProperty(key, values[index] ?? '')
  ),
  true
);

var _release = (node: HTMLElement): void =>
  void (node.style.setProperty('--chrome-fade', `${CHROME_FLIP.fade}ms`),
  _KEYS.forEach((key) => void node.style.removeProperty(key)),
  setTimeout(
    () => void node.style.removeProperty('--chrome-fade'),
    CHROME_FLIP.fade + 100
  ));

var _flip = (part: ChromePart, theme: Theme): boolean =>
  ((node) => (node && _release(node), (_state.shown[part] = theme), false))(
    _node(part)
  );

var _onCrossfade = (run: () => void): void =>
  ((timer, listen) =>
    void (document.addEventListener('transitionrun', listen, true),
    (_state.stopWait = () =>
      void (clearTimeout(timer),
      document.removeEventListener('transitionrun', listen, true),
      (_state.stopWait = _noop)))))(
    setTimeout(() => void (_state.stopWait(), run()), CHROME_FLIP.wait),
    (event: TransitionEvent) =>
      void (
        event.target instanceof HTMLVideoElement &&
        event.propertyName === 'opacity' &&
        (_state.stopWait(), run())
      )
  );

var _schedule = (scene: SceneMode, theme: Theme, parts: ChromePart[]): void =>
  ((run) => (scene === 'video' ? _onCrossfade(run) : run()))(
    (
      (shot: string) => () =>
        parts.forEach(
          (part) =>
            void _later(
              () => _flip(part, theme),
              flipAt(scene, theme, shot, part)
            )
        )
    )(_shot())
  );

export var followChrome = (theme: Theme): void =>
  ((scene) =>
    void (_clear(),
    ((held) =>
      void (scene && held.length > 0 && _schedule(scene, theme, held)))(
      _PARTS.filter((part) =>
        ((node, shown, values) =>
          node && scene && shown !== theme && values
            ? _hold(node, values)
            : _flip(part, theme))(
          _node(part),
          _state.shown[part] ?? theme,
          _state.seen.get(_state.shown[part] ?? theme)
        )
      )
    ),
    _state.seen.set(theme, _read())))(_scene());
