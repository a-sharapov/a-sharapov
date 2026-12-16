import { onPageSwap } from './router.svelte.ts';
import { tiltOf } from './tilt.ts';

var _SHEET = '#content .sheet[data-shot="sketchbook"]';
var _reduced = matchMedia('(prefers-reduced-motion: reduce)');

var _state = {
  surface: null as HTMLElement | null,
  events: new AbortController(),
  frame: 0,
  x: 0,
  y: 0,
};

var _tilt = (surface: HTMLElement, rect: DOMRect): void =>
  void (surface.style.setProperty(
    '--tilt-x',
    String(tiltOf(_state.x, rect.left, rect.width))
  ),
  surface.style.setProperty(
    '--tilt-y',
    String(tiltOf(_state.y, rect.top, rect.height))
  ));

var _apply = (): void =>
  void ((_state.frame = 0),
  _state.surface &&
    _tilt(_state.surface, _state.surface.getBoundingClientRect()));

var _move = (event: PointerEvent): void =>
  void (
    event.isPrimary &&
    event.pointerType === 'mouse' &&
    ((_state.x = event.clientX),
    (_state.y = event.clientY),
    _state.frame === 0 && (_state.frame = requestAnimationFrame(_apply)))
  );

var _reset = (): void =>
  void (cancelAnimationFrame(_state.frame),
  (_state.frame = 0),
  _state.surface?.style.removeProperty('--tilt-x'),
  _state.surface?.style.removeProperty('--tilt-y'));

var _listen = (surface: HTMLElement, signal: AbortSignal): void =>
  void (surface.addEventListener('pointermove', _move, {
    passive: true,
    signal,
  }),
  surface.addEventListener('pointerleave', _reset, { signal }),
  surface.addEventListener('pointercancel', _reset, { signal }));

var _find = (): void =>
  ((sheet) =>
    void (_state.events.abort(),
    _reset(),
    (_state.surface = _reduced.matches
      ? null
      : (sheet?.querySelector<HTMLElement>('.relief') ?? sheet)),
    _state.surface &&
      _listen(_state.surface, (_state.events = new AbortController()).signal)))(
    document.querySelector<HTMLElement>(_SHEET)
  );

export var watchRelief = (): void =>
  void (_reduced.addEventListener('change', _find), onPageSwap(_find), _find());
