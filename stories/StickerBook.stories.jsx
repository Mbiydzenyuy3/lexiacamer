import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import StickerBook from '../src/StickerBook';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.stickers} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/6 Sticker Book', component: StickerBook, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <StickerBook {...args} lang={globals.lang} t={i18n[globals.lang]} />;
const args = { stats: { stars: 30 }, unlockedStickers: ['lion_cub'], onUnlockSticker: fn(), onBack: fn() };
export const SomeUnlocked = { render, args };
export const ConfirmUnlock = { render, args, play: async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getAllByRole('button').at(-1));
} };
export const NoStarsYet = { render, args: { ...args, stats: { stars: 0 }, unlockedStickers: [] } };
export const AllCollected = { render, args: { ...args, unlockedStickers: ['lion_cub', 'grey_parrot', 'tortoise', 'dog', 'baobab', 'mt_cameroon'] } };
