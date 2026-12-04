import { mount } from 'svelte';
import { delay, localize } from '#lib/common/utils.ts';
import type { Dictionary } from '#lib/i18n/context.ts';
import SentNote from './SentNote.svelte';
import { watchSent } from './sent.svelte.ts';

type Word = (key: string) => string;

var _FORM = 'form[data-cms-form]';

var _GROUP = '[data-field="checkbox"]';

var _PROXY = 'input[type="checkbox"][required]:disabled';

var _BOXES = 'input[type="checkbox"]:enabled';

var _ERROR = '.field-error';

var _EVENTS = ['focusin', 'input', 'change', 'submit'];

var _SUMMARY_MS = 120;

var _watched = new WeakSet<HTMLFormElement>();

var _known =
  (t: Word): Word =>
  (key) =>
    t(key) === key ? '' : t(key);

var _formOf = (target: EventTarget | null): HTMLFormElement | null =>
  target instanceof Element ? target.closest<HTMLFormElement>(_FORM) : null;

var _syncGroup = (group: HTMLElement): void =>
  ((boxes) =>
    void boxes[0]?.setCustomValidity(
      boxes.some((box) => box.checked) ? '' : group.dataset.message || '-'
    ))([...group.querySelectorAll<HTMLInputElement>(_BOXES)]);

var _sync = (form: HTMLFormElement): void =>
  void [...form.querySelectorAll<HTMLElement>(_GROUP)]
    .filter((group) => group.querySelector(_PROXY))
    .forEach(_syncGroup);

var _count = (form: HTMLFormElement): number =>
  form.querySelectorAll(_ERROR).length;

var _say = (region: HTMLElement, form: HTMLFormElement, text: string): void =>
  void ((region.textContent = ''),
  delay(_SUMMARY_MS).then(
    () =>
      void (
        _count(form) > 0 &&
        (region.textContent = text.replace('{n}', String(_count(form))))
      )
  ));

var _touches = (nodes: NodeList): boolean =>
  [...nodes].some((node) => node instanceof Element && node.matches(_ERROR));

var _summarize =
  (form: HTMLFormElement, text: string) =>
  (records: MutationRecord[]): void =>
    ((region, added, removed) =>
      void (
        region &&
        (added
          ? _say(region, form, text)
          : removed && (region.textContent = ''))
      ))(
      form.querySelector<HTMLElement>('[data-summary]'),
      records.some((record) => _touches(record.addedNodes)),
      records.some((record) => _touches(record.removedNodes))
    );

var _watch = (form: HTMLFormElement, word: Word): void =>
  void (
    _watched.has(form) ||
    (_watched.add(form),
    word('inquiry.failed') && (form.dataset.failed = word('inquiry.failed')),
    word('inquiry.errors') &&
      new MutationObserver(_summarize(form, word('inquiry.errors'))).observe(
        form,
        { childList: true, subtree: true }
      ))
  );

var _tend =
  (word: Word) =>
  (event: Event): void =>
    ((form) => void (form && (_watch(form, word), _sync(form))))(
      _formOf(event.target)
    );

var _note = (dictionary: Dictionary): void =>
  ((footer) =>
    void mount(SentNote, {
      target: footer?.parentElement ?? document.body,
      anchor: footer ?? undefined,
      props: { t: dictionary },
    }))(document.querySelector('footer.colophon'));

export var watchInquiry = (dictionary: Dictionary): void =>
  ((tend) =>
    void (_EVENTS.forEach(
      (name) => void document.addEventListener(name, tend, true)
    ),
    watchSent(),
    _note(dictionary)))(_tend(_known(localize(dictionary))));
