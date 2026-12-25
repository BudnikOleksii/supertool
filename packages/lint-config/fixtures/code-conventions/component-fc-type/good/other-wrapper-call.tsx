import { prepareScreen } from './prepare-screen';

interface ScreenProps {
  title: string;
}

export const Screen = prepareScreen((props: ScreenProps) => props.title);
