import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import SignIn from '../src/auth/SignIn';
import { AuthProvider } from '../src/auth/AuthProvider';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.signin} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Parent/1 Sign in', component: SignIn, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <AuthProvider><SignIn {...args} t={i18n[globals.lang]} /></AuthProvider>;
export const EnterEmail = { render, args: { onBack: fn() } };
