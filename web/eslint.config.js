import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // src/ui holds the ui-design standard's shared files, copied unchanged: never edit, never lint.
  { ignores: ['dist', 'node_modules', 'src/ui/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Same limits as the API: small files, small functions. Split by role instead.
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'no-console': 'error',
    },
  },
  // A React component's markup is formatted one attribute per line, so a 40-line component holds about 15 lines of
  // logic. Components get 80 lines; every other limit, and 40 lines for plain functions in .ts files, stays.
  {
    files: ['**/*.tsx'],
    rules: {
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },
  { files: ['vite.config.ts', 'vite-version.ts'], languageOptions: { globals: globals.node } },
);
