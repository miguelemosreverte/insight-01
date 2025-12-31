/**
 * Scenario Loaders
 *
 * Provides deterministic test data for various road intelligence scenarios.
 */

import { RoadDatabase } from '../db.js';
import { loadNjHighwaysScenario, NJ_HIGHWAYS_META, getNjHighwaysExpectedResults } from './nj-highways.js';

/**
 * Available scenarios
 */
export const SCENARIOS = {
    'nj-highways': {
        load: loadNjHighwaysScenario,
        meta: NJ_HIGHWAYS_META,
        getExpectedResults: getNjHighwaysExpectedResults,
    },
} as const;

export type ScenarioName = keyof typeof SCENARIOS;

/**
 * Load a scenario into a database by name.
 *
 * @param db - Database instance
 * @param name - Scenario name
 */
export function loadScenario(db: RoadDatabase, name: ScenarioName): void {
    const scenario = SCENARIOS[name];
    if (!scenario) {
        throw new Error(`Unknown scenario: ${name}. Available: ${Object.keys(SCENARIOS).join(', ')}`);
    }
    scenario.load(db);
}

/**
 * Get scenario metadata by name.
 *
 * @param name - Scenario name
 */
export function getScenarioMeta(name: ScenarioName) {
    const scenario = SCENARIOS[name];
    if (!scenario) {
        throw new Error(`Unknown scenario: ${name}. Available: ${Object.keys(SCENARIOS).join(', ')}`);
    }
    return scenario.meta;
}

/**
 * Get expected results for a scenario.
 *
 * @param name - Scenario name
 */
export function getExpectedResults(name: ScenarioName) {
    const scenario = SCENARIOS[name];
    if (!scenario) {
        throw new Error(`Unknown scenario: ${name}. Available: ${Object.keys(SCENARIOS).join(', ')}`);
    }
    return scenario.getExpectedResults();
}

/**
 * List all available scenarios
 */
export function listScenarios(): ScenarioName[] {
    return Object.keys(SCENARIOS) as ScenarioName[];
}

// Re-export NJ highways specific exports
export { NJ_HIGHWAYS_META, getNjHighwaysExpectedResults, loadNjHighwaysScenario };
