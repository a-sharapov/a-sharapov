export var ASSETS = '/media' as const;

export var SHOTS = [
  'intro',
  'portrait',
  'landscape',
  'resume',
  'sketchbook',
  'tablet',
] as const;

export var SCENE_MEDIA =
  '(min-width: 48.0625rem) and (min-height: 30.0625rem)' as const;

var _STORE = 'AS_';

export var STORAGE = {
  theme: `${_STORE}theme`,
  sound: `${_STORE}sound`,
  scene: `${_STORE}scene`,
} as const;

export var INQUIRY_SENT = 'inquiry:sent';

export var SENT_HOLD = 3.2;
