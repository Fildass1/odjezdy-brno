import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import { join } from 'node:path';
import tseslint from 'typescript-eslint';

const repoRoot = join(import.meta.dirname, '..');

export default defineConfig([
  { ignores: ['spike/**'] },
  js.configs.recommended,
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { import: importPlugin },
    settings: { 'import/resolver': { node: { extensions: ['.ts', '.js'] } } },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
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
