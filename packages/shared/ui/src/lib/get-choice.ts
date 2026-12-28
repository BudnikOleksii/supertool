interface ChoiceOption {
  value: string;
  label: string;
}

type Choice = { status: 'known'; label: string } | { status: 'empty' } | { status: 'unknown' };

export const getChoice = (optionList: ChoiceOption[], value: string | undefined): Choice => {
  const chosenOption = optionList.find((option) => option.value === value);

  if (chosenOption) {
    return { status: 'known', label: chosenOption.label };
  }

  return { status: value === undefined || value === '' ? 'empty' : 'unknown' };
};
