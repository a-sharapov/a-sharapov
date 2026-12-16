import { type Component, mount, unmount } from 'svelte';
import { INQUIRY_SENT } from '#lib/common/constants.ts';
import { shell } from '#lib/common/shell.svelte.ts';
import type { ContactRecord, NavItem } from '#lib/common/types.ts';
import PaperCard from '#lib/components/@Content/Card/PaperCard.svelte';
import SceneLoaderExtras from '#lib/components/@UX/SceneLoader/SceneLoaderExtras.svelte';
import sound from '#lib/components/@UX/Sound/engine.ts';
import type { Dictionary } from '#lib/i18n/context.ts';
import HeaderHost from './HeaderHost.svelte';
import { watchInquiry } from './inquiry.ts';
import { mountLeaves, watchLeaves } from './leaves.ts';
import { watchPan } from './pan.ts';
import { addPrintLink } from './print-link.ts';
import { mountProduction } from './production.ts';
import { watchRelief } from './relief.ts';
import { onPageSwap, startRouter } from './router.svelte.ts';
import ViewerHost from './ViewerHost.svelte';

type Boot = { i18n: Dictionary; contacts: ContactRecord[]; nav: NavItem[] };

type Instance = Record<string, unknown>;

var _boot = (): Boot =>
  JSON.parse(document.getElementById('as-boot')?.textContent || '{}') as Boot;

var _replace = <P extends Record<string, unknown>>(
  node: Element | null,
  component: Component<P>,
  props: P
): Instance | null =>
  node?.parentNode
    ? ((instance) => (node.remove(), instance))(
        mount(component, {
          target: node.parentNode as Element,
          anchor: node,
          props,
        })
      )
    : null;

var _pageMounts = (boot: Boot): Instance[] => (
  sound.cancel(),
  addPrintLink(boot.i18n),
  mountProduction(),
  mountLeaves(boot.i18n),
  [...document.querySelectorAll('#content [data-mount="paper-card"]')].flatMap(
    (node): Instance[] =>
      ((instance) => (instance ? [instance] : []))(
        _replace(node, PaperCard, { t: boot.i18n, contacts: boot.contacts })
      )
  )
);

var _alignRows = (event: Event): void =>
  ((area) =>
    void (
      area instanceof HTMLTextAreaElement &&
      area.closest('form[data-cms-form]') &&
      ((row) => void (area.scrollTop = Math.round(area.scrollTop / row) * row))(
        Number.parseFloat(getComputedStyle(area).lineHeight)
      )
    ))(event.target);

var _inert = (): void =>
  void $effect.root(() => {
    $effect(
      () =>
        void document
          .getElementById('content')
          ?.toggleAttribute('inert', shell.choosing)
    );
  });

var _start = (boot: Boot): void =>
  ((pages) =>
    void (_replace(document.querySelector('header.chrome'), HeaderHost, {
      t: boot.i18n,
      nav: boot.nav,
    }),
    _replace(
      document.querySelector('.scene-loader [data-mount="loader-extras"]'),
      SceneLoaderExtras,
      {
        t: boot.i18n,
      }
    ),
    _replace(document.querySelector('[data-mount="viewer"]'), ViewerHost, {
      t: boot.i18n,
      contacts: boot.contacts,
      nav: boot.nav,
    }),
    _inert(),
    watchInquiry(boot.i18n),
    watchPan(),
    watchRelief(),
    watchLeaves(),
    onPageSwap(
      () =>
        void (pages.current.forEach((instance) => void unmount(instance)),
        (pages.current = _pageMounts(boot)),
        document
          .getElementById('content')
          ?.toggleAttribute('inert', shell.choosing))
    ),
    document.addEventListener('scrollend', _alignRows, true),
    addEventListener(
      'cms:form-sent',
      () => void dispatchEvent(new CustomEvent(INQUIRY_SENT))
    ),
    startRouter()))({ current: _pageMounts(boot) });

_start(_boot());
