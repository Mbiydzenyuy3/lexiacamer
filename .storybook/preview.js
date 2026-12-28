import '../src/index.css';

const phone = (name, width, height) => ({ name, styles: { width: `${width}px`, height: `${height}px` }, type: 'mobile' });

export default {
  globalTypes: {
    lang: { description: 'Language', toolbar: { icon: 'globe', items: [{ value: 'en', title: 'English' }, { value: 'fr', title: 'Français' }], dynamicTitle: true } },
  },
  initialGlobals: { lang: 'en', viewport: { value: 'phone' } },
  parameters: {
    layout: 'fullscreen',
    controls: { disable: true },
    viewport: { options: { phone: phone('Phone', 390, 844), small: phone('Small phone', 320, 568), tablet: phone('Tablet', 820, 1180) } },
    options: { storySort: { method: 'alphabetical', order: ['How to use this', 'Child', 'Parent', 'School', 'Everywhere', 'Proposed'] } },
  },
};
