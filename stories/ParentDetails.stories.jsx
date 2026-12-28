import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import ParentOnboarding from '../src/auth/ParentOnboarding';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.details} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Parent/3 Details', component: ParentOnboarding, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ParentOnboarding {...args} lang={globals.lang} t={i18n[globals.lang]} />;
export const ChildStep = { render, args: { studentId: 's1', initialChildName: 'Amina', onBack: fn(), onDone: fn() } };
