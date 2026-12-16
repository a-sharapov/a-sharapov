import { panOf } from '#lib/components/@UX/Sound/cues.ts';
import sound from '#lib/components/@UX/Sound/engine.ts';

var _STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

var _show = (stages: HTMLElement[], active?: HTMLElement): void =>
  stages.forEach(
    (stage) => void stage.toggleAttribute('data-preview', stage === active)
  );

var _key = (
  stages: HTMLElement[],
  input: HTMLInputElement,
  event: KeyboardEvent
): void =>
  ((step, index) =>
    void (step
      ? (event.preventDefault(),
        _show(
          stages,
          stages[
            ((index < 0 && step < 0 ? 0 : index) + step + stages.length) %
              stages.length
          ]
        ))
      : event.key === 'Enter'
        ? (event.preventDefault(), input.click())
        : event.key === 'Escape' && _show(stages)))(
    _STEPS[event.key],
    stages.findIndex((stage) => stage.hasAttribute('data-preview'))
  );

var _connect = (input: HTMLInputElement, stages: HTMLElement[]): void =>
  void (input.addEventListener('keydown', (event) =>
    _key(stages, input, event)
  ),
  input.addEventListener('blur', () => _show(stages)),
  input.addEventListener('change', () =>
    ((box) =>
      sound.paper(
        input.checked ? 'assemble' : 'separate',
        panOf((box.left + box.right) / innerWidth - 1)
      ))(input.parentElement!.getBoundingClientRect())
  ),
  stages.forEach(
    (stage) =>
      void (stage.addEventListener(
        'pointerenter',
        (event) => void (event.pointerType !== 'touch' && _show(stages, stage))
      ),
      stage.addEventListener('click', () => _show(stages, stage)),
      stage.addEventListener(
        'pointerleave',
        (event) => void (event.pointerType !== 'touch' && _show(stages))
      ),
      stage.addEventListener('pointercancel', () => _show(stages)))
  ));

export var mountProduction = (): void =>
  ((input) =>
    void (
      input &&
      _connect(
        input,
        Array.from(
          document.querySelectorAll<HTMLElement>('#content .production-stage')
        )
      )
    ))(
    document.querySelector<HTMLInputElement>('#content .production > input')
  );
