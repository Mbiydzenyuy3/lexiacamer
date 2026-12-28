import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import ParentDashboard from '../src/ParentDashboard';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.parent} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Parent/4 Dashboard', component: ParentDashboard, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ParentDashboard {...args} lang={globals.lang} t={i18n[globals.lang]} />;
const args = { stats: { words: 42, stars: 180 }, missedPhonemes: { TH: 6, A: 3, NG: 1 }, onResetProgress: fn(), onBack: fn() };
export const WithHardSounds = { render, args };
export const NothingYet = { render, args: { ...args, stats: { words: 0, stars: 0 }, missedPhonemes: {} } };
