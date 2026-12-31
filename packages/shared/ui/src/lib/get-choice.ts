interface ChoiceOption {
  value: string;
  label: string;
  description?: string;
}

type Choice = { status: 'known'; label: string } | { status: 'empty' } | { status: 'unknown' };

export const getChoice = (optionList: ChoiceOption[], value: string | undefined): Choice => {
  const chosenOption = optionList.find((option) => option.value === value);

  if (chosenOption) {
    const { label, description } = chosenOption;

    return {
      status: 'known',
      label: description === undefined ? label : `${label} · ${description}`,
    };
  }

  return { status: value === undefined || value === '' ? 'empty' : 'unknown' };
};
