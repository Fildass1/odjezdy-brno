/* global __dirname */
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

// Which folders a folder must NOT import from. Keep in sync with docs/ARCHITECTURE.md, "Module boundaries".
const forbidden = {
  './contracts': ['./src', './tests', './pipeline'],
  './src': ['./pipeline', './tests'],
  './src/engine': ['./src/app', './src/ui', './src/data', './src/realtime'],
  './src/realtime': ['./src/app', './src/ui', './src/data'],
  './src/data': ['./src/app', './src/ui'],
  './src/ui': ['./src/app', './src/data', './src/realtime'],
};

module.exports = defineConfig([
  expoConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'import/no-restricted-paths': [
        'error',
        {
          basePath: __dirname,
          zones: Object.entries(forbidden).map(([target, from]) => ({
            target,
            from,
            message: 'Module boundary: see docs/ARCHITECTURE.md.',
          })),
        },
      ],
    },
  },
  // Type-aware rules for the app code.
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  // Allow-lists: everything else, packages included, is an error.
  {
    files: ['src/engine/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '^(?!\\./|(\\.\\./)+contracts/)', message: 'src/engine/ may import only itself and contracts/.' },
          ],
        },
      ],
    },
  },
  {
    files: ['contracts/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)', message: 'contracts/ imports nothing.' }] },
      ],
    },
  },
  // Turns off every ESLint rule that would disagree with Prettier; keep it after the other configs.
  prettierConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*', 'pipeline/*', '.worktrees/*', '.claude/*'],
  },
]);
