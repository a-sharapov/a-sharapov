<script lang="ts">
  import Art from '$components/Art';
  import { t } from '$core';

  const stages = [
    {
      key: 'brief',
      mark: 'M2 3.5h15v11H9L5 18v-3.5H2ZM17 8h5v10h-3v3.5L15 18h-4v-3.5M5 7.25h9M5 10.75h6',
    },
    {
      key: 'plan',
      mark: 'M8.5 2.5h7v5h-7ZM2 16.5h5v5H2Zm7.5 0h5v5h-5Zm7.5 0h5v5h-5ZM12 7.5v9M4.5 16.5V12h15v4.5',
    },
    {
      key: 'design',
      mark: 'M2.5 21.5 5 9l8-3 5 5-3 8ZM11.5 4.5l3-3 8 8-3 3ZM2.5 21.5l6.09-6.09M12 14a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    },
    {
      key: 'data',
      mark: 'M7 6.5 1.5 12 7 17.5M17 6.5l5.5 5.5-5.5 5.5M14.5 3 9.5 21',
    },
    {
      key: 'test',
      mark: 'M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM15.3 15.3 22 22M6.5 10l2.4 2.4 4.7-4.9',
    },
    {
      key: 'launch',
      mark: 'M1.5 10.5 22 2 18 21 11.5 16 8.5 21l-1-8ZM7.5 13 22 2 11.5 16',
    },
  ];
</script>

<label class="relief production">
  <input
    type="checkbox"
    autocomplete="off"
    aria-label={t('process_assemble')}
    aria-describedby="production-description"
  />
  <span class="sr-only" id="production-description">
    {t('process_title')}. {stages.map(({ key }) => t(`process_${key}`)).join(', ')}.
    {t('process_layers')}
  </span>
  <span class="production-map" aria-hidden="true">
    <svg
      class="production-route"
      viewBox="0 0 1320 1160"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      aria-hidden="true"
    >
      {#each [0, 60, 120, 180, 240] as angle (angle)}
        <path
          transform={`rotate(${angle} 660 580)`}
          d="M562 129.67H758M744 117.67L758 129.67L744 141.67"
        />
      {/each}
    </svg>
    <Art name="site-exploded" />
    {#each stages as stage, i (stage.key)}
      <span class="production-stage" data-stage={stage.key} style:--angle={`${(i - 2) * 60}deg`}>
        <Art name={`process-${stage.key}`} />
        <span class="stage-title">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.45"
            aria-hidden="true"
          >
            <path d={stage.mark} />
          </svg>
          {t(`process_${stage.key}`)}
        </span>
      </span>
    {/each}
  </span>
</label>
