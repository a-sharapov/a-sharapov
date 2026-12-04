<!-- @component
Бумажная визитка упрощённой версии: по тапу переворачивается оборотом с контактами. Переворот добавляет скрипт `shell`.
-->
<script lang="ts">
  import { contacts, splitLabel } from '$components/Site';
  import Svg from '$components/Svg';
  import { t } from '$core';

  const _ICONS = { phone: 'phone', telegram: 'telegram', email: 'mail' };

  const reach = contacts()
    .filter(({ kind }) => kind in _ICONS)
    .map((contact, index, list) =>
      (({ 0: head, 1: tail }) => ({
        id: contact.id,
        link: contact.href,
        icon: list[index - 1]?.kind === contact.kind ? '' : _ICONS[contact.kind],
        head,
        tail,
      }))(splitLabel(contact.label))
    );
</script>

<div class="paper-card" data-mount="paper-card">
  <div class="turn">
    <button
      type="button"
      class="face"
      aria-label="{t('profile_tagline')} — {t('a11y_flipCardHint')}"
      aria-pressed="false"
    >
      <span class="logo" aria-hidden="true"><Svg name="logo" /></span>
      <span class="tagline" aria-hidden="true">{t('profile_tagline')}</span>
      <span class="hint" aria-hidden="true"><Svg name="turn" /></span>
    </button>
    <div class="back" inert>
      <p class="name">{t('profile_name')}</p>
      <p class="role">{t('profile_role')}</p>
      <ul>
        {#each reach as { id, link, icon, head, tail } (id)}
          <li>
            <span class="icon" aria-hidden="true"
              >{#if icon}
                <Svg name={icon} />
              {/if}</span
            >
            <a href={link}
              >{head}
              {#if tail}
                <strong>{tail}</strong>
              {/if}</a
            >
          </li>
        {/each}
      </ul>
    </div>
  </div>
</div>
