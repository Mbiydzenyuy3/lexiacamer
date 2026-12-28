import React from 'react';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import { WordFlip } from './Proposed';
import SpecTable from './SpecTable';
import { PROPOSED } from './spec';

const docs = { page: () => <><Title /><SpecTable spec={PROPOSED.flip} /><Primary /><Stories includePrimary={false} /></> };
export default { title: "Proposed/2 Word Flip", component: WordFlip, tags: ['autodocs'], parameters: { docs } };

export const Flip = { args:{ } };
