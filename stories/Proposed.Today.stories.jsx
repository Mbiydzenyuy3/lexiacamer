import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { Today } from './Proposed';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.today} /><Primary /><Stories includePrimary={false} /></> };
export default { title: "Proposed/1 Today's 5 minutes", component: Today, tags: ['autodocs'], parameters: { docs } };

export const Start = { args:{ } };
export const SoundQuestion = { args:{ start: 'sounds' } };
export const Finished = { args:{ start: 'done' } };
