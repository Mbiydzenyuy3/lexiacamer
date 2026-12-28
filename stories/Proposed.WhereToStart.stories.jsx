import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { WhereToStart } from './Proposed';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.check} /><Primary /><Stories includePrimary={false} /></> };
export default { title: "Proposed/3 Where to start", component: WhereToStart, tags: ['autodocs'], parameters: { docs } };

export const FirstQuestion = { args:{ } };
export const WordQuestion = { args:{ at: 3 } };
export const Finished = { args:{ at: 6 } };
