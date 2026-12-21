module.exports = {
  preset: 'jest-expo',
  globalSetup: '<rootDir>/jest.global-setup.js',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // Not `<rootDir>/tests/**` in testMatch: on Windows it matches nothing inside `.worktrees/`.
  roots: ['<rootDir>/src', '<rootDir>/contracts', '<rootDir>/tests'],
  testMatch: ['**/*.test.ts?(x)'],
  passWithNoTests: false,
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
