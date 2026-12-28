import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist', 'dev-dist', 'dist-e2e', 'storybook-static', 'content', 'coverage', 'test-results'] },

  // The app: runs in the browser, JSX, React hooks rules.
  {
    files: ['src/**/*.{js,jsx}', 'stories/**/*.{js,jsx}', '.storybook/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      // Warn, not error: what is left are "reset or load when X changes"
      // effects that behave correctly and cost at most one extra render.
      // Rewriting them (WordForge, the school screens) needs a browser QA pass,
      // not a lint-driven refactor. Fix them there, then set this back to error.
      'react-hooks/set-state-in-effect': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // JSX usage isn't visible to the core rule without eslint-plugin-react;
      // capitalised names are components, so don't report them as unused.
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_', ignoreRestSiblings: true, caughtErrors: 'none' }],
    },
  },

  // Maintainer scripts and config files: Node, never shipped to the browser.
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.{js,mjs}', '*.config.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true, caughtErrors: 'none' }],
    },
  },

  // Tests.
  {
    files: ['**/*.test.{js,jsx}', 'tests/e2e/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },

  // Stories export many things per file by design; Storybook handles the reload.
  { files: ['stories/**', '.storybook/**'], rules: { 'react-refresh/only-export-components': 'off' } },
];
