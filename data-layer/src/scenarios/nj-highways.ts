/**
 * NJ Highways Scenario Loader
 *
 * Provides deterministic test data for NJ highway analysis.
 *
 * Data summary:
 * - I-95: 15 roadworks + 3 closures = 18 events
 * - Route 1: 12 roadworks
 * - I-78: 8 roadworks
 * - I-280: 5 roadworks
 * - George Washington Bridge: 2 closures
 *
 * Total: 40 roadworks + 5 closures = 45 events
 */

import { RoadDatabase } from '../db.js';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * NJ Highways scenario metadata
 */
export const NJ_HIGHWAYS_META = {
    name: 'nj-highways',
    description: 'NJ Highway Analysis - concentrated roadworks on major NJ highways',
    totalEvents: 45,
    roadworks: 40,
    closures: 5,
    roadworksByHighway: {
        'I-95': 15,
        'Route 1': 12,
        'I-78': 8,
        'I-280': 5,
    },
    closuresByLocation: {
        'I-95': 3,
        'George Washington Bridge': 2,
    },
} as const;

/**
 * Load the NJ highways scenario into a database.
 *
 * @param db - Database instance to load the scenario into
 */
export function loadNjHighwaysScenario(db: RoadDatabase): void {
    // Resolve seed file path
    const seedPath = join(__dirname, '..', '..', '..', 'scenarios', 'nj-highways', 'setup', 'seed.sql');

    if (!existsSync(seedPath)) {
        throw new Error(`NJ highways seed file not found at: ${seedPath}`);
    }

    const seedSql = readFileSync(seedPath, 'utf-8');
    db.execScript(seedSql);
}

/**
 * Get expected query results for the NJ highways scenario.
 * Useful for testing and validation.
 */
export function getNjHighwaysExpectedResults() {
    return {
        // Top highways by roadwork count
        topHighwaysByRoadworks: [
            { road_name: 'I-95', count: 15 },
            { road_name: 'Route 1', count: 12 },
            { road_name: 'I-78', count: 8 },
            { road_name: 'I-280', count: 5 },
        ],

        // Total roadworks in NJ
        totalRoadworksNJ: 40,

        // Total closures
        totalClosures: 5,

        // I-95 specific counts
        i95Roadworks: 15,
        i95Closures: 3,
        i95Total: 18,

        // Overlapping closures (for testing)
        overlappingClosures: {
            ids: ['nj-i95-cl-001', 'nj-i95-cl-002'],
            date: '2024-01-15',
        },
    };
}
