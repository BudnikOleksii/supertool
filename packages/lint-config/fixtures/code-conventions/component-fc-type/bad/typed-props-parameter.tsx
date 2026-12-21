interface ButtonProps {
  label: string;
}

export const Button = (props: ButtonProps) => <button type="button">{props.label}</button>;
