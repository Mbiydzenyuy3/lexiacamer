import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import WordForge from '../src/WordForge';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.forge} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/5 Word Forge', component: WordForge, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <WordForge {...args} lang={globals.lang} t={i18n[globals.lang]} />;
export const Spelling = { render, args: { stats: { words: 12, streak: 4, stars: 65 }, onWordCorrect: fn(), onWordMissed: fn(), onRoundComplete: fn() } };
