import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/core/**'] }, // src/core is the vendored api-design file: never edit, never lint
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Small files and small functions: split by role instead (see references/splitting-code.md).
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 10],
      'max-params': ['error', 4],
      'no-console': 'error',
    },
  },
  {
    files: ['scripts/**'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
  // describe() callbacks hold a whole file of tests, so the per-function limit does not apply to them.
  { files: ['test/**'], rules: { 'max-lines-per-function': 'off' } },
);
