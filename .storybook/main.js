export default {
  stories: ['../stories/**/*.stories.jsx'],
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook/react-vite', options: { builder: { viteConfigPath: '.storybook/vite.config.js' } } },
  staticDirs: ['../public'],
  core: { disableTelemetry: true },
};
