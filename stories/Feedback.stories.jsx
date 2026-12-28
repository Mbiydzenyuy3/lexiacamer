import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import FeedbackButton from '../src/FeedbackButton';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.feedback} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Everywhere/Feedback', component: FeedbackButton, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <FeedbackButton {...args} lang={globals.lang} t={i18n[globals.lang]} />;
export const Closed = { render, args: { screen: 'home' } };
export const Open = { render, args: { screen: 'home' }, play: async ({ canvas, userEvent }) => { await userEvent.click(canvas.getAllByRole('button')[0]); } };
