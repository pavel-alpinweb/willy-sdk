import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#usage
import storybook from 'eslint-plugin-storybook';

export default tseslint.config(
    {
      ignores: [
        'dist',
        'dist-ssr',
        'storybook-static',
        'coverage',
        'playwright-report',
        'test-results',
      ],
    },
    {
      extends: [js.configs.recommended, ...tseslint.configs.recommended],
      files: ['**/*.{ts,tsx}'],
      languageOptions: {
        ecmaVersion: 2020,
        globals: globals.browser,
      },
      plugins: {
        'react-hooks': reactHooks,
        'react-refresh': reactRefresh,
      },
      rules: {
        ...reactHooks.configs.recommended.rules,
        'react-refresh/only-export-components': [
          'warn',
          { allowConstantExport: true },
        ],
        semi: ['error', 'always'],
        curly: ['error', 'multi'],
        'nonblock-statement-body-position': ['error', 'beside'],
        'function-call-argument-newline': ['error', 'never'],
        'function-paren-newline': ['error', 'never'],
      },
    },
    storybook.configs['flat/recommended']
);
