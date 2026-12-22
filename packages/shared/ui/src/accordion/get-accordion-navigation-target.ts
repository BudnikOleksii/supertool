const TRIGGER_SELECTOR = '[data-slot="accordion-trigger"]';
const ROOT_SELECTOR = '[data-slot="accordion"]';
const FIRST_INDEX = 0;
const INDEX_STEP = 1;
const NOT_FOUND_INDEX = -1;

type NavigationStep = number | 'first' | 'last';

interface AccordionNavigationConfig {
  root: HTMLElement;
  current: EventTarget;
  key: string;
  orientation: 'horizontal' | 'vertical';
  dir: 'ltr' | 'rtl';
}

const getStepByKey = ({
  key,
  orientation,
  dir,
}: Pick<AccordionNavigationConfig, 'key' | 'orientation' | 'dir'>): NavigationStep | null => {
  const forwardStep = dir === 'rtl' ? -INDEX_STEP : INDEX_STEP;
  const keyStepMap: Record<string, NavigationStep> = {
    Home: 'first',
    End: 'last',
    ...(orientation === 'vertical'
      ? { ArrowDown: INDEX_STEP, ArrowUp: -INDEX_STEP }
      : { ArrowRight: forwardStep, ArrowLeft: -forwardStep }),
  };

  return keyStepMap[key] ?? null;
};

const checkIsEnabledTrigger = (element: EventTarget): element is HTMLButtonElement =>
  element instanceof HTMLButtonElement && !element.disabled;

const getEnabledTriggerList = (root: HTMLElement): HTMLButtonElement[] =>
  [...root.querySelectorAll(TRIGGER_SELECTOR)]
    .filter((trigger) => trigger.closest(ROOT_SELECTOR) === root)
    .filter(checkIsEnabledTrigger);

const getTargetIndex = (step: NavigationStep, currentIndex: number, length: number): number => {
  if (step === 'first') {
    return FIRST_INDEX;
  }

  if (step === 'last') {
    return length - INDEX_STEP;
  }

  return (currentIndex + step + length) % length;
};

export const getAccordionNavigationTarget = ({
  root,
  current,
  key,
  orientation,
  dir,
}: AccordionNavigationConfig): HTMLButtonElement | null => {
  const step = getStepByKey({ key, orientation, dir });
  const triggerList = getEnabledTriggerList(root);
  const currentIndex = checkIsEnabledTrigger(current)
    ? triggerList.indexOf(current)
    : NOT_FOUND_INDEX;
  if (step === null || currentIndex === NOT_FOUND_INDEX) {
    return null;
  }

  return triggerList[getTargetIndex(step, currentIndex, triggerList.length)] ?? null;
};
