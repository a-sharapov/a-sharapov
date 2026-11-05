import { getContext, setContext } from 'svelte';
import type { Translate } from '#lib/common/types.ts';
import { localize } from '#lib/common/utils.ts';

const _KEY = 'getTranslation';

export type Dictionary = Record<string, unknown>;

export var provideTranslation = (dictionary: () => Dictionary): void =>
  void setContext(_KEY, () => localize(dictionary()));

export var useTranslation = (): (() => Translate) =>
  getContext<() => Translate>(_KEY);
