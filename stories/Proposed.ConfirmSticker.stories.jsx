import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { ConfirmSticker } from './Proposed.Confirm';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.confirmSticker} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Proposed/5 Confirm, stickers', component: ConfirmSticker, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <ConfirmSticker {...args} lang={globals.lang} />;
export const Online = { render, args: {} };
