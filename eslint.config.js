// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Layer boundaries (see CLAUDE.md › Architecture). */
const PURE_FORBIDDEN = {
  patterns: [
    {
      group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*'],
      message: 'Código puro (testado em Node): sem React, RN ou Expo.',
    },
  ],
};

module.exports = defineConfig([
  expoConfig,
  { ignores: ['android/*', 'ios/*', '.expo/*', '.agents/*', 'node_modules/*'] },
  {
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      // TODO(refatoração, fase 6): voltar para 'error' depois de reescrever hooks e telas.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
  // Testes definem TZ antes dos imports de propósito.
  { files: ['tests/**'], rules: { 'import/first': 'off' } },
  {
    files: [
      'src/domain/**',
      'src/data/sql.ts',
      'src/data/migrations.ts',
      'src/data/repositories/**',
      'src/sync/syncHealth.ts',
      'src/platform/health/source.ts',
      'src/platform/health/healthConnectMapping.ts',
      'src/platform/health/demoHealthSource.ts',
    ],
    rules: { 'no-restricted-imports': ['error', PURE_FORBIDDEN] },
  },
  {
    files: ['src/screens/**', 'src/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/data/*', '**/data/**'], message: 'Telas usam os hooks de src/hooks, nunca o banco direto.' },
            {
              group: ['**/platform/health/*Source', '**/platform/scale/useBleScale', '**/platform/scale/useDemoScale'],
              message: 'Use os switch points (healthSource, useScale).',
            },
          ],
        },
      ],
    },
  },
]);
