import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import PhonicsLab from '../src/PhonicsLab';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.phonics} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/3 Phonics Lab', component: PhonicsLab, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <PhonicsLab {...args} lang={globals.lang} t={i18n[globals.lang]} />;
export const Explore = { render, args: { onPhonemeAttempt: fn() } };
export const Challenge = { render, args: Explore.args, play: async ({ canvas, userEvent }) => { await userEvent.click(canvas.getAllByRole('button')[0]); } };
