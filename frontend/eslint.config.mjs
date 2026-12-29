import nextConfig from 'eslint-config-next';

export default [
  ...nextConfig,
  {
    rules: {
      'react/no-unescaped-entities': 'warn',
      // React Compiler rules: set-state-in-effect and preserve-manual-memoization
      // fire on valid patterns (fetch on mount, reset on tab change, restore from
      // localStorage). These are intentional throughout the codebase — turned off.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/static-components': 'warn',
      'react-hooks/exhaustive-deps': 'warn',
      '@next/next/no-location-assign-relative-destination': 'warn',
    },
  },
];
