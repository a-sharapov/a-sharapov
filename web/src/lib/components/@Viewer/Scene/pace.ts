export var BRISK = 0.66;

var _INERT = 'a, button, input, textarea, select, label, summary';

var _seen = new Set<string>();

var _key = (path: string) => path.replace(/\/+$/, '') || '/';

export var markSeen = (path: string) => void _seen.add(_key(path));

export var wasSeen = (path: string) => _seen.has(_key(path));

export var forgetSeen = () => _seen.clear();

export var pacedSeconds = (seconds: number, brisk: boolean) =>
  seconds * (brisk ? BRISK : 1);

export var hurries = (event: Event): boolean =>
  event instanceof KeyboardEvent
    ? event.key === 'Escape'
    : !(event.target instanceof Element && event.target.closest(_INERT));
