import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import HomeScreen from '../src/HomeScreen';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.home} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/2 Home', component: HomeScreen, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <HomeScreen {...args} lang={globals.lang} t={i18n[globals.lang]} />;
const args = { user: { name: 'Amina', avatar: 'parrot' }, onNavigate: fn(), stats: { words: 12, streak: 4, stars: 65 } };
export const Playing = { render, args };
export const FirstVisit = { render, args: { ...args, stats: { words: 0, streak: 0, stars: 0 } } };
export const TodayDone = { render, args: { ...args, todayDone: true } };
export const LongName = { render, args: { ...args, user: { name: 'Marie-Antoinette Ngo Bassong Tchakounte', avatar: 'lion' } } };
