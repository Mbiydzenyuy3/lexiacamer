import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import Settings from '../src/Settings';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.settings} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'Child/7 Settings', component: Settings, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <Live {...args} lang={globals.lang} />;
function Live({ lang, start, onBack }) {
  const [settings, setSettings] = React.useState(start);
  return <Settings t={i18n[lang]} lang={lang} settings={settings} setSettings={setSettings} onBack={onBack} />;
}
export const Default = { render, args: { start: { dyslexiaMode: false, letterVoice: 'standard' }, onBack: fn() } };
