import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['tests/integration/**/*.test.ts'],
        globals: true,
        environment: 'node',
        testTimeout: 30000,
        reporters: ['verbose'],
    },
    resolve: {
        alias: {
            '@road-intel/agent-workflow': './agent-workflow/src',
            '@road-intel/claude-runner': './claude-runner/src',
            '@road-intel/data-layer': './data-layer/src',
            '@road-intel/ui-components': './ui-components/src',
        },
    },
});
