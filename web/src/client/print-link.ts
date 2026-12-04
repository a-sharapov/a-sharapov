import { localize } from '#lib/common/utils.ts';
import type { Dictionary } from '#lib/i18n/context.ts';

var _REACH = '#content[data-slug="cv"] header.person p.reach';

var _known =
  (t: (key: string) => string) =>
  (key: string): string =>
    t(key) === key ? '' : t(key);

var _link = (label: string, hint: string): HTMLButtonElement =>
  Object.assign(document.createElement('button'), {
    type: 'button',
    className: 'pdf',
    textContent: label,
    onclick: () => window.print(),
    ...(hint ? { title: hint } : {}),
  });

export var addPrintLink = (dictionary: Dictionary): void =>
  ((word, reach) =>
    void (
      reach &&
      !reach.querySelector('.pdf') &&
      word('cv.pdf') &&
      reach.append(_link(word('cv.pdf'), word('cv.pdfTitle')))
    ))(_known(localize(dictionary)), document.querySelector(_REACH));
