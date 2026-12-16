export var pipe =
  <T, U = T>(...fns: Array<(arg: any) => any>) =>
  (payload?: T): U =>
    fns.reduce<T | Promise<T> | undefined>(
      (arg: T | Promise<T> | undefined, fn: (...args: any) => any) =>
        arg instanceof Promise ? arg.then(fn) : fn(arg),
      payload
    ) as U;

export var delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export var clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));

export var lerp = (from: number, to: number, t: number): number =>
  from + (to - from) * t;

export var splitLabel = (label: string): [head: string, tail: string] =>
  ((match) => (match ? [match[1]!, match[2]!] : [label, '']))(
    label.match(/^(.*\)\s*)(.+)$/)
  );

export var localize =
  (dictionary: Record<string, unknown>) =>
  (nestedKey: string): string =>
    pipe<string, string>(
      ($: string) =>
        $.split('.').reduce<unknown>(
          (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
          dictionary
        ),
      ($: unknown) => (typeof $ === 'string' ? $ : nestedKey)
    )(nestedKey);

export var isClient = typeof window !== 'undefined';

export var savesData = () =>
  isClient &&
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;
