// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Layer boundaries (see CLAUDE.md › Architecture). */
const NO_REACT = {
  group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*'],
  message: 'Código puro (testado em Node): sem React, RN ou Expo.',
};
const NO_DATA = {
  group: ['**/data/*', '**/data/**'],
  message: 'Telas usam os hooks de src/hooks, nunca o banco direto.',
};
const NO_NATIVE_SOURCES = {
  group: [
    '**/platform/health/*Source',
    '**/platform/scale/useBleScale',
    '**/platform/scale/useDemoScale',
    '**/platform/notifications/*',
  ],
  message: 'Use os switch points (healthSource, useScale) e os hooks (useReminders).',
};
const DOMAIN_ONLY = {
  group: ['**/ui/**', '**/data/**', '**/hooks/**', '**/platform/**', '**/sync/**', '**/screens/**', '**/app/**'],
  message: 'O domínio não depende de nenhuma outra camada.',
};

module.exports = defineConfig([
  expoConfig,
  { ignores: ['android/*', 'ios/*', '.expo/*', '.agents/*', 'node_modules/*'] },
  {
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/set-state-in-effect': 'error',
      'react-hooks/refs': 'error',
    },
  },
  // Testes definem TZ antes dos imports de propósito.
  { files: ['tests/**'], rules: { 'import/first': 'off' } },
  { files: ['src/domain/**'], rules: { 'no-restricted-imports': ['error', { patterns: [NO_REACT, DOMAIN_ONLY] }] } },
  {
    files: [
      'src/data/sql.ts',
      'src/data/migrations.ts',
      'src/data/repositories/**',
      'src/sync/syncHealth.ts',
      'src/platform/health/source.ts',
      'src/platform/health/healthConnectMapping.ts',
      'src/platform/health/demoHealthSource.ts',
      'src/platform/notifications/source.ts',
      'src/platform/notifications/demoReminders.ts',
    ],
    rules: { 'no-restricted-imports': ['error', { patterns: [NO_REACT] }] },
  },
  {
    files: ['src/screens/**', 'src/ui/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [NO_DATA, NO_NATIVE_SOURCES] }] },
  },
  // Pure UI logic (formatting, view models): tested in Node, so also no React/RN/Expo. Must come after the block above.
  {
    files: ['src/ui/format.ts', 'src/ui/syncText.ts', 'src/screens/*/viewModel.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [NO_REACT, NO_DATA, NO_NATIVE_SOURCES] }] },
  },
]);
