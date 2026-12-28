import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import Onboarding from '../src/Onboarding';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.onboarding} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/1 First time', component: Onboarding, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <Onboarding {...args} lang={globals.lang} t={i18n[globals.lang]} />;
export const AskName = { render, args: { onComplete: fn() } };
