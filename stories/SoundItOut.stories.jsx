import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import BlendGame from '../src/BlendGame';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.blend} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/4 Sound It Out', component: BlendGame, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <BlendGame {...args} lang={globals.lang} t={i18n[globals.lang]} />;
const steady = () => 0.3;   // the same round every time
const args = { rng: steady, onWordCorrect: fn(), onWordMissed: fn(), onRoundComplete: fn() };
export const NewWord = { render, args };
export const Right = { render, args, play: async ({ canvasElement, userEvent }) => {
  for (const b of canvasElement.querySelectorAll('.blend-picture')) {
    if (!canvasElement.querySelector('.blend-next')) await userEvent.click(b);
  }
} };
