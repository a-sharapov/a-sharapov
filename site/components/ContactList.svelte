<!-- @component
Левая колонка контактов: имя, должность и контакты группами из своей настройки `contacts`.
-->
<script lang="ts">
  import { contacts, splitLabel } from '$components/Site';
  import Svg from '$components/Svg';
  import { site, t } from '$core';

  let { title = '' } = $props();

  const _ICONS = {
    phone: 'phone',
    telegram: 'telegram',
    email: 'mail',
    linkedin: 'linkedin',
    github: 'github',
  };

  const _EXTERNAL = ['telegram', 'linkedin', 'github'];

  const _rows = (group) =>
    group.map(({ id, kind, label, href }, index) =>
      (({ 0: head, 1: tail }) => ({
        id,
        href,
        external: _EXTERNAL.includes(kind),
        icon: group[index - 1]?.kind === kind ? '' : (_ICONS[kind] ?? ''),
        head,
        tail,
      }))(splitLabel(label))
    );

  const notes = ['contacts_reply', 'contacts_solo']
    .map((key) => site().i18n?.[key] ?? '')
    .filter(Boolean);

  const groups = Object.values(
    contacts().reduce(
      (acc, contact) => ({
        ...acc,
        [contact.group]: [...(acc[contact.group] ?? []), contact],
      }),
      {}
    )
  ).map(_rows);
</script>

<header class="profile">
  <h1><span class="sr-only">{title} —</span> {t('profile_name')}</h1>
  <p class="role">{t('profile_role')}</p>
  {#if notes.length}
    <ul class="notes">
      {#each notes as note (note)}
        <li>{note}</li>
      {/each}
    </ul>
  {/if}
  <div class="reach">
    {#each groups as group, index (index)}
      <ul>
        {#each group as { id, href, external, icon, head, tail } (id)}
          <li>
            <span class="icon" aria-hidden="true"
              >{#if icon}
                <Svg name={icon} />
              {/if}</span
            >
            {#if href}
              <a
                {href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer external' : undefined}
                >{head}
                {#if tail}
                  <strong>{tail}</strong>
                {/if}</a
              >
            {:else}
              <span
                >{head}
                {#if tail}
                  <strong>{tail}</strong>
                {/if}</span
              >
            {/if}
          </li>
        {/each}
      </ul>
    {/each}
  </div>
</header>
