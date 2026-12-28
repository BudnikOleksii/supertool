import type { Meta, StoryObj } from '@storybook/react-vite';

import { expect } from 'storybook/test';

import { Typography } from '@supertool/ui/src/typography/Typography';

import { getRequiredElement } from '../get-required-element';

const FONT_FAMILY = 'Montserrat';
const UKRAINIAN_TEXT = 'Їжак і ґава з’їли борщ на є-ринку за 1 250,50 ₴';
const UKRAINIAN_CHARACTER_LIST = ['і', 'ї', 'є', 'ґ', '₴'] as const;
const WHOLE_UNICODE_RANGE = 'U+0-10FFFF';

const FONT_WEIGHT_LIST = [
  { name: 'regular', value: 400 },
  { name: 'medium', value: 500 },
  { name: 'semibold', value: 600 },
  { name: 'bold', value: 700 },
  { name: 'extra-bold', value: 800 },
] as const;

const FACE_REQUEST_LIST = FONT_WEIGHT_LIST.flatMap(({ value }) =>
  UKRAINIAN_CHARACTER_LIST.map((character) => ({ weight: value, character })),
);

const getFamilyName = (family: string): string => family.replaceAll('"', '');

const meta = {
  title: 'Primitives/Typography',
  component: Typography,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Typography>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TitleXl: Story = {
  args: { children: 'Title XL', variant: 'title-xl' },
};

export const TitleL: Story = {
  args: { children: 'Title L', variant: 'title-l' },
};

export const TitleM: Story = {
  args: { children: 'Title M', variant: 'title-m' },
};

export const TitleS: Story = {
  args: { children: 'Title S', variant: 'title-s' },
};

export const TitleXs: Story = {
  args: { children: 'Title XS', variant: 'title-xs' },
};

export const BodyL: Story = {
  args: { children: 'Body L — primary reading size', variant: 'body-l' },
};

export const BodyM: Story = {
  args: { children: 'Body M — default body copy', variant: 'body-m' },
};

export const BodyS: Story = {
  args: { children: 'Body S — captions and helper text', variant: 'body-s' },
};

export const SemiboldBody: Story = {
  args: { children: 'Semibold body copy', variant: 'body-m', fontWeight: 'semibold' },
};

export const CustomTag: Story = {
  args: { children: 'Title styles on a span', variant: 'title-s', tag: 'span' },
};

export const Ukrainian: Story = {
  render: () => (
    <div>
      {FONT_WEIGHT_LIST.map(({ name }) => (
        <Typography key={name} variant="body-l" fontWeight={name}>
          {UKRAINIAN_TEXT}
        </Typography>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { fontFamily } = getComputedStyle(getRequiredElement(canvasElement, 'p'));

    await expect(getFamilyName(fontFamily).startsWith(FONT_FAMILY)).toBe(true);
    await Promise.all(
      FACE_REQUEST_LIST.map(async ({ weight, character }) => {
        const faceList = await document.fonts.load(`${weight} 14px "${FONT_FAMILY}"`, character);
        const faceSummaryList = faceList.map((face) => ({
          family: getFamilyName(face.family),
          weight: face.weight,
          status: face.status,
          hasLimitedRange: face.unicodeRange !== WHOLE_UNICODE_RANGE,
        }));

        await expect(faceSummaryList, `${character} in the weight ${weight}`).toContainEqual({
          family: FONT_FAMILY,
          weight: String(weight),
          status: 'loaded',
          hasLimitedRange: true,
        });
      }),
    );
  },
};
