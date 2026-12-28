import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import Today from '../src/Today';

const docs = { page: () => <><Title /><SpecTable spec={SPEC.today} /><Primary /><Stories includePrimary={false} /></> };
export default { title: "Child/8 Today's 5 minutes", component: Today, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <Today {...args} t={i18n[globals.lang]} />;
const args = { name: 'Amina', sounds: ['TH', 'A', 'NG'], rng: () => 0.4, onAttempt: fn(), onFinish: fn(), onHome: fn() };
export const Start = { render, args };
export const Question = { render, args: { ...args, startAt: 0 } };
export const Finished = { render, args: { ...args, startAt: 3 } };
export const LongName = { render, args: { ...args, name: 'Marie-Antoinette Ngo Bassong Tchakounte' } };
