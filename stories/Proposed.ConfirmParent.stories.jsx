import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { ConfirmParent } from './Proposed.Confirm';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.confirmParent} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Proposed/4 Confirm, parent', component: ConfirmParent, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ConfirmParent {...args} lang={globals.lang} />;
export const Online = { render, args: {} };
export const Offline = { render, args: { offline: true } };
