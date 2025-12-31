/**
 * Data Layer - Public API
 *
 * SQLite-based data layer for road closures and roadworks information.
 * Uses sql.js for pure JavaScript SQLite operations.
 *
 * @example
 * ```typescript
 * import { createDatabase, loadScenario, Database } from '@road-intel/data-layer';
 *
 * // Create and initialize database
 * const db = await createDatabase(':memory:');
 *
 * // Load test scenario
 * loadScenario(db, 'nj-highways');
 *
 * // Or use the database's built-in method
 * db.loadScenario('nj-highways');
 *
 * // Query data
 * const results = db.query(`
 *     SELECT road_name, COUNT(*) as count
 *     FROM road_events
 *     WHERE state = ? AND event_type = ?
 *     GROUP BY road_name
 *     ORDER BY count DESC
 * `, ['NJ', 'roadwork']);
 *
 * // Get schema info for agents
 * const schema = db.getSchema();
 *
 * // Clean up
 * db.close();
 * ```
 */

// Database exports
export {
    RoadDatabase,
    Database,
    createDatabase,
    type SchemaInfo,
    type TableInfo,
    type ColumnInfo,
    type ViewInfo,
    type IndexInfo,
    type QueryResult,
} from './db.js';

// Scenario exports
export {
    loadScenario,
    getScenarioMeta,
    getExpectedResults,
    listScenarios,
    SCENARIOS,
    type ScenarioName,
    // NJ highways specific
    NJ_HIGHWAYS_META,
    getNjHighwaysExpectedResults,
    loadNjHighwaysScenario,
} from './scenarios/index.js';

// Geohash utilities
export {
    computeGeohash,
    decodeGeohash,
    getGeohashBounds,
    getGeohashNeighbors,
    DEFAULT_PRECISION,
} from './geohash.js';

/**
 * Convenience function to create a database and query it in one step.
 *
 * @param sql - SQL query string
 * @param params - Query parameters (optional)
 * @param scenario - Optional scenario to load before querying
 * @returns Promise resolving to query results
 *
 * @example
 * ```typescript
 * const results = await query(
 *     'SELECT road_name, COUNT(*) FROM road_events GROUP BY road_name',
 *     [],
 *     'nj-highways'
 * );
 * ```
 */
export async function query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
    scenario?: 'nj-highways'
): Promise<T[]> {
    const { createDatabase } = await import('./db.js');
    const db = await createDatabase(':memory:');

    if (scenario) {
        db.loadScenario(scenario);
    }

    try {
        return db.query<T>(sql, params);
    } finally {
        db.close();
    }
}

/**
 * Get the schema from a fresh database.
 * Useful for agents that need schema information.
 *
 * @returns Promise resolving to schema information
 */
export async function getSchema() {
    const { createDatabase } = await import('./db.js');
    const db = await createDatabase(':memory:');
    try {
        return db.getSchema();
    } finally {
        db.close();
    }
}
