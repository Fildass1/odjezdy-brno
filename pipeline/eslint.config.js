import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import { join } from 'node:path';
import tseslint from 'typescript-eslint';

const repoRoot = join(import.meta.dirname, '..');

// The app by its alias or by a path out of the package. The resolver misses these forms (`x.js` for x.ts, `@/x`).
const appImport = '^(@/|(\\.\\./){2,}src/)';
const appImportMessage = 'Module boundary: pipeline/ must not import the app (src/).';

export default defineConfig([
  { ignores: ['spike/**'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { import: importPlugin },
    settings: { 'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.json'] } } },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-restricted-imports': ['error', { patterns: [{ regex: appImport, message: appImportMessage }] }],
      // The rule above does not see import(); `/` is written as \u002F because a selector's regex cannot hold it.
      'no-restricted-syntax': [
        'error',
        {
          selector: `ImportExpression > Literal[value=/${appImport.replaceAll('/', '\\u002F')}/]`,
          message: appImportMessage,
        },
      ],
      // Module boundary (docs/ARCHITECTURE.md): of the whole repository, only pipeline/ and contracts/.
      'import/no-restricted-paths': [
        'error',
        {
          basePath: repoRoot,
          zones: [
            {
              target: './pipeline',
              from: './',
              except: ['./pipeline', './contracts'],
              message: 'Module boundary: pipeline/ may import only itself and contracts/.',
            },
          ],
        },
      ],
    },
  },
]);
