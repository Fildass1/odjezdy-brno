module.exports = {
  preset: 'jest-expo',
  globalSetup: '<rootDir>/jest.global-setup.js',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/scripts/', '<rootDir>/pipeline/'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
