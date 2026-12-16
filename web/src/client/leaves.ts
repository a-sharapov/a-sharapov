import { leaf } from '#lib/common/leaf.svelte.ts';
import { localize } from '#lib/common/utils.ts';
import sound from '#lib/components/@UX/Sound/engine.ts';
import type { Dictionary } from '#lib/i18n/context.ts';

type Pager = {
  sheet: HTMLElement;
  leaves: HTMLElement;
  at: HTMLElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
};

var _SHEET = '#content .sheet[data-shot="resume"]';
var _CHEVRON =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>';
var _SWAP_MS = { next: 220, prev: 400 };
var _LOCK_MS = 560;
var _WHEEL = 48;
var _SWIPE = 48;

var _state = {
  pager: null as Pager | null,
  timer: 0,
  locked: 0,
  wheel: 0,
  wheelAt: 0,
  touch: null as { x: number; y: number } | null,
};

var _count = (leaves: HTMLElement): number =>
  Math.max(1, Math.round(leaves.scrollWidth / Math.max(1, leaves.clientWidth)));

var _clamp = (index: number): number =>
  Math.min(Math.max(index, 0), leaf.count - 1);

var _place = (pager: Pager): void =>
  void (pager.leaves.scrollLeft = leaf.index * pager.leaves.clientWidth);

var _show = (pager: Pager): void =>
  void ((leaf.count = _count(pager.leaves)),
  (leaf.index = _clamp(leaf.index)),
  (pager.at.textContent = `${leaf.index + 1} / ${leaf.count}`),
  (pager.prev.disabled = leaf.index === 0),
  (pager.next.disabled = leaf.index === leaf.count - 1),
  pager.sheet.toggleAttribute('data-leaves-many', leaf.count > 1));

var _settle = (pager: Pager): void =>
  void (_place(pager), _show(pager), pager.sheet.removeAttribute('data-turn'));

var _turn = (pager: Pager, index: number): void =>
  void ((leaf.step = Math.sign(index - leaf.index)),
  (leaf.index = index),
  (leaf.turns += 1),
  pager.sheet.setAttribute('data-turn', leaf.step > 0 ? 'next' : 'prev'),
  sound.paper(leaf.step > 0 ? 'next' : 'prev'),
  clearTimeout(_state.timer),
  (_state.timer = window.setTimeout(
    () => _settle(pager),
    _SWAP_MS[leaf.step > 0 ? 'next' : 'prev']
  )),
  (_state.locked = performance.now() + _LOCK_MS),
  window.scrollTo({ top: 0, behavior: 'smooth' }));

var _go = (index: number): boolean =>
  ((pager, target) =>
    pager !== null && target !== leaf.index
      ? (_turn(pager, target), true)
      : false)(_state.pager, _clamp(index));

var _sync = (pager: Pager): void =>
  ((index) =>
    void (
      !pager.sheet.hasAttribute('data-turn') &&
      (index !== leaf.index &&
        ((leaf.step = Math.sign(index - leaf.index)),
        (leaf.index = index),
        (leaf.turns += 1)),
      _settle(pager))
    ))(
    _clamp(
      Math.round(
        pager.leaves.scrollLeft / Math.max(1, pager.leaves.clientWidth)
      )
    )
  );

var _button = (name: string, label: string): HTMLButtonElement =>
  Object.assign(document.createElement('button'), {
    type: 'button',
    className: name,
    innerHTML: _CHEVRON,
    ariaLabel: label,
    title: label,
  });

var _build = (sheet: HTMLElement, word: (key: string) => string): Pager =>
  ((leaves, bar, at, prev, next) => (
    leaves.append(...sheet.childNodes),
    bar.append(prev, at, next),
    sheet.append(leaves, bar),
    sheet.setAttribute('data-leafed', ''),
    { sheet, leaves, at, prev, next }
  ))(
    Object.assign(document.createElement('div'), { className: 'leaves' }),
    Object.assign(document.createElement('div'), { className: 'leafing' }),
    Object.assign(document.createElement('span'), { className: 'at' }),
    _button('prev', word('a11y.prevLeaf')),
    _button('next', word('a11y.nextLeaf'))
  );

var _wire = (pager: Pager): Pager => (
  pager.at.setAttribute('aria-hidden', 'true'),
  pager.prev.addEventListener('click', () => void _go(leaf.index - 1)),
  pager.next.addEventListener('click', () => void _go(leaf.index + 1)),
  pager.leaves.addEventListener('scroll', () => _sync(pager), {
    passive: true,
  }),
  new ResizeObserver(() => _settle(pager)).observe(pager.leaves),
  pager
);

var _reset = (): void =>
  void (clearTimeout(_state.timer),
  (leaf.index = 0),
  (leaf.count = 1),
  (leaf.step = 0));

export var mountLeaves = (dictionary: Dictionary): void =>
  ((sheet) =>
    void (_reset(),
    (_state.pager =
      sheet && !sheet.hasAttribute('data-leafed')
        ? _wire(_build(sheet, localize(dictionary)))
        : null),
    _state.pager && _show(_state.pager)))(
    document.querySelector<HTMLElement>(_SHEET)
  );

var _limit = (): number =>
  document.documentElement.scrollHeight - window.innerHeight;

var _atEnd = (): boolean => window.scrollY >= _limit() - 1;

var _atStart = (): boolean => window.scrollY <= 1;

var _many = (): boolean => _state.pager !== null && leaf.count > 1;

var _typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

var _KEYS: Record<string, () => boolean> = {
  ArrowRight: () => _go(leaf.index + 1),
  ArrowLeft: () => _go(leaf.index - 1),
  PageDown: () => _atEnd() && _go(leaf.index + 1),
  PageUp: () => _atStart() && _go(leaf.index - 1),
  ' ': () => _atEnd() && _go(leaf.index + 1),
  End: () => _limit() <= 1 && _go(leaf.count - 1),
  Home: () => _limit() <= 1 && _go(0),
};

var _onKey = (event: KeyboardEvent): void =>
  void (
    _many() &&
    !_typing(event.target) &&
    !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) &&
    (event.target as Element | null)?.tagName !== 'BUTTON' &&
    _KEYS[event.key]?.() &&
    event.preventDefault()
  );

var _axis = (event: WheelEvent): number =>
  Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;

var _free = (event: WheelEvent, delta: number): boolean =>
  Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
  (delta > 0 ? _atEnd() : _atStart());

var _onWheel = (event: WheelEvent): void =>
  ((delta, now) =>
    void (
      _many() &&
      !event.ctrlKey &&
      _free(event, delta) &&
      ((_state.wheel =
        now - _state.wheelAt > 240 ||
        Math.sign(delta) !== Math.sign(_state.wheel)
          ? delta
          : _state.wheel + delta),
      (_state.wheelAt = now),
      Math.abs(_state.wheel) >= _WHEEL &&
        now > _state.locked &&
        (_go(leaf.index + Math.sign(_state.wheel)), (_state.wheel = 0)))
    ))(_axis(event), performance.now());

var _onDown = (event: PointerEvent): void =>
  void (_state.touch =
    event.pointerType === 'touch' && _many()
      ? { x: event.clientX, y: event.clientY }
      : null);

var _onUp = (event: PointerEvent): void =>
  ((from) =>
    void ((_state.touch = null),
    from &&
      ((dx, dy) =>
        Math.abs(dx) > _SWIPE &&
        Math.abs(dx) > 2 * Math.abs(dy) &&
        _go(leaf.index - Math.sign(dx)))(
        event.clientX - from.x,
        event.clientY - from.y
      )))(_state.touch);

export var watchLeaves = (): void =>
  void (addEventListener('keydown', _onKey),
  addEventListener('wheel', _onWheel, { passive: true }),
  addEventListener('pointerdown', _onDown, { passive: true }),
  addEventListener('pointerup', _onUp, { passive: true }));
