import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['frontend/vendor/**', 'frontend/assets/**', 'backend/**', 'node_modules/**'] },
  js.configs.recommended,
  { files: ['**/*.js', '**/*.cjs', '**/*.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['frontend/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, Chart: 'readonly', L: 'readonly' },
    },
    rules: { 'no-unused-vars': ['error', { vars: 'local', caughtErrors: 'none' }] },
  },
  {
    files: ['frontend/admin-tools.js'],
    languageOptions: {
      globals: {
        $: 'readonly',
        apiFetch: 'readonly',
        loadData: 'readonly',
        esc: 'readonly',
        dzd: 'readonly',
        state: 'readonly',
      },
    },
  },
  { files: ['frontend/admin.js'], languageOptions: { globals: { showPicker: 'readonly' } } },
  { files: ['frontend/script.js'], languageOptions: { globals: { HERO_SLIDES: 'readonly' } } },
  {
    files: ['frontend/map.js', 'frontend/assistant.js'],
    languageOptions: {
      globals: { formatDetailPrice: 'readonly', escapeHtml: 'readonly', API_BASE: 'readonly' },
    },
  },
  { files: ['scripts/*'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/**'],
    rules: { 'no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }] },
  },
  { rules: { 'no-empty': ['error', { allowEmptyCatch: true }] } },
];
