export const COLOR = {
  red: 'red',
} as const;

export type Color = (typeof COLOR)[keyof typeof COLOR];
