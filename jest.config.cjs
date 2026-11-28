module.exports = {
    testEnvironment: 'node',
    collectCoverageFrom: ['src/lib/**/*.js', '!src/lib/**/*.test.js', '!src/lib/**/__mocks__/**'],
    coverageThreshold: {
        global: {statements: 80, lines: 80}
    },
    transform: {
        '^.+\\.js$': 'babel-jest'
    }
};