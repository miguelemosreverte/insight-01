/**
 * Query Tool for Claude Runner
 *
 * Executes SQL queries against the road events database.
 * Integrates with @road-intel/data-layer for database operations.
 */

import type { Entity, Artifact } from '../memory/types.js';
import type { ToolResult, ToolContext } from './index.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Input for the query tool
 */
export interface QueryToolInput {
    /** SQL query to execute */
    sql: string;
    /** Query parameters for parameterized queries */
    params?: (string | number | null)[];
    /** Maximum rows to return */
    limit?: number;
    /** Whether to include row count */
    includeCount?: boolean;
}

/**
 * Output from the query tool
 */
export interface QueryToolOutput {
    /** Query result rows */
    rows: Record<string, unknown>[];
    /** Number of rows returned */
    rowCount: number;
    /** Total matching rows (if includeCount) */
    totalCount?: number;
    /** Query execution time */
    queryTimeMs: number;
    /** Columns in result set */
    columns: string[];
    /** Whether results were truncated */
    truncated: boolean;
}

// =============================================================================
// Query Validation
// =============================================================================

/**
 * Dangerous SQL patterns to block
 */
const DANGEROUS_PATTERNS = [
    /\bDROP\b/i,
    /\bDELETE\b/i,
    /\bTRUNCATE\b/i,
    /\bINSERT\b/i,
    /\bUPDATE\b/i,
    /\bALTER\b/i,
    /\bCREATE\b/i,
    /\bGRANT\b/i,
    /\bREVOKE\b/i,
    /\bEXEC\b/i,
    /\bEXECUTE\b/i,
    /\bATTACH\b/i,
    /\bDETACH\b/i,
    /--/,  // SQL comments
    /;.*;/,  // Multiple statements
];

/**
 * Validate SQL query for safety
 */
function validateQuery(sql: string): { valid: boolean; issues: string[] } {
    const issues: string[] = [];

    // Check for dangerous patterns
    for (const pattern of DANGEROUS_PATTERNS) {
        if (pattern.test(sql)) {
            issues.push(`Query contains potentially dangerous pattern: ${pattern.source}`);
        }
    }

    // Must be a SELECT query
    if (!/^\s*SELECT\b/i.test(sql)) {
        issues.push('Only SELECT queries are allowed');
    }

    return {
        valid: issues.length === 0,
        issues,
    };
}

/**
 * Enforce LIMIT clause on query
 */
function enforceLimit(sql: string, maxLimit: number): string {
    const limitMatch = sql.match(/\bLIMIT\s+(\d+)/i);

    if (limitMatch) {
        const currentLimit = parseInt(limitMatch[1], 10);
        if (currentLimit > maxLimit) {
            return sql.replace(/\bLIMIT\s+\d+/i, `LIMIT ${maxLimit}`);
        }
        return sql;
    }

    // Add LIMIT if not present
    return `${sql.trim()} LIMIT ${maxLimit}`;
}

// =============================================================================
// Entity Extraction
// =============================================================================

/**
 * Extract entities from query results
 */
function extractEntitiesFromResults(rows: Record<string, unknown>[]): Entity[] {
    const entities: Entity[] = [];
    const seen = new Set<string>();

    for (const row of rows) {
        // Extract state codes
        if (typeof row['state'] === 'string') {
            const key = `state:${row['state']}`;
            if (!seen.has(key)) {
                entities.push({ type: 'state', value: row['state'] });
                seen.add(key);
            }
        }

        // Extract road names
        if (typeof row['road_name'] === 'string') {
            const key = `road:${row['road_name']}`;
            if (!seen.has(key)) {
                entities.push({ type: 'road', value: row['road_name'] });
                seen.add(key);
            }
        }

        // Extract counties
        if (typeof row['county'] === 'string') {
            const key = `county:${row['county']}`;
            if (!seen.has(key)) {
                entities.push({ type: 'county', value: row['county'] });
                seen.add(key);
            }
        }
    }

    return entities;
}

// =============================================================================
// Query Tool Implementation
// =============================================================================

/**
 * Execute a SQL query against the road events database
 */
export async function queryTool(
    input: QueryToolInput,
    context: ToolContext
): Promise<ToolResult<QueryToolOutput>> {
    const startTime = Date.now();
    const { sql, params = [], limit = 1000, includeCount = false } = input;

    // Validate query
    const validation = validateQuery(sql);
    if (!validation.valid) {
        return {
            success: false,
            error: `Query validation failed: ${validation.issues.join('; ')}`,
            durationMs: Date.now() - startTime,
        };
    }

    // Enforce limit
    const safeSql = enforceLimit(sql, limit);

    try {
        // Dynamic import of data-layer to avoid hard dependency
        const dataLayer = await import('@road-intel/data-layer').catch(() => null);

        if (!dataLayer) {
            // Return mock data for development/testing
            return executeMockQuery(safeSql, params, startTime, includeCount);
        }

        // Create database connection
        const dbPath = context.dbPath ?? ':memory:';
        const db = await dataLayer.createDatabase(dbPath);

        try {
            // Execute query
            const rows = db.query<Record<string, unknown>>(safeSql, params);
            const queryTimeMs = Date.now() - startTime;

            // Get column names
            const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

            // Get total count if requested
            let totalCount: number | undefined;
            if (includeCount) {
                // Extract base query for counting
                const countSql = buildCountQuery(sql);
                if (countSql) {
                    const countResult = db.query<{ count: number }>(countSql, params);
                    totalCount = countResult[0]?.count;
                }
            }

            // Extract entities
            const entities = extractEntitiesFromResults(rows);

            return {
                success: true,
                data: {
                    rows,
                    rowCount: rows.length,
                    totalCount,
                    queryTimeMs,
                    columns,
                    truncated: rows.length >= limit,
                },
                entities,
                durationMs: queryTimeMs,
            };
        } finally {
            db.close();
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            success: false,
            error: `Query execution failed: ${message}`,
            durationMs: Date.now() - startTime,
        };
    }
}

/**
 * Build a count query from a SELECT query
 */
function buildCountQuery(sql: string): string | null {
    // Simple transformation - may not work for all queries
    const match = sql.match(/^\s*SELECT\s+.+?\s+FROM\s+(.+?)(?:\s+LIMIT\s+\d+)?$/is);
    if (match) {
        return `SELECT COUNT(*) as count FROM ${match[1].replace(/\s+LIMIT\s+\d+$/i, '')}`;
    }
    return null;
}

/**
 * Execute mock query for development
 */
function executeMockQuery(
    sql: string,
    params: (string | number | null)[],
    startTime: number,
    includeCount: boolean
): ToolResult<QueryToolOutput> {
    // Return empty result set
    console.warn('[QueryTool] No data-layer available, returning mock result');

    return {
        success: true,
        data: {
            rows: [],
            rowCount: 0,
            totalCount: includeCount ? 0 : undefined,
            queryTimeMs: Date.now() - startTime,
            columns: [],
            truncated: false,
        },
        durationMs: Date.now() - startTime,
    };
}

// =============================================================================
// Convenience Functions
// =============================================================================

/**
 * Build a simple SELECT query
 */
export function buildSimpleQuery(
    table: string,
    columns: string[] = ['*'],
    where?: Record<string, unknown>,
    orderBy?: string,
    limit?: number
): { sql: string; params: (string | number | null)[] } {
    const selectClause = columns.join(', ');
    let sql = `SELECT ${selectClause} FROM ${table}`;
    const params: (string | number | null)[] = [];

    if (where && Object.keys(where).length > 0) {
        const conditions: string[] = [];
        for (const [key, value] of Object.entries(where)) {
            if (value !== undefined) {
                conditions.push(`${key} = ?`);
                params.push(value as string | number | null);
            }
        }
        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }
    }

    if (orderBy) {
        sql += ` ORDER BY ${orderBy}`;
    }

    if (limit) {
        sql += ` LIMIT ${limit}`;
    }

    return { sql, params };
}

/**
 * Build an aggregation query
 */
export function buildAggregationQuery(
    table: string,
    groupBy: string,
    aggregations: Array<{ column: string; func: 'COUNT' | 'SUM' | 'AVG' | 'MAX' | 'MIN'; alias: string }>,
    where?: Record<string, unknown>,
    orderBy?: string,
    limit?: number
): { sql: string; params: (string | number | null)[] } {
    const selectParts = [groupBy];
    for (const agg of aggregations) {
        selectParts.push(`${agg.func}(${agg.column}) as ${agg.alias}`);
    }

    let sql = `SELECT ${selectParts.join(', ')} FROM ${table}`;
    const params: (string | number | null)[] = [];

    if (where && Object.keys(where).length > 0) {
        const conditions: string[] = [];
        for (const [key, value] of Object.entries(where)) {
            if (value !== undefined) {
                conditions.push(`${key} = ?`);
                params.push(value as string | number | null);
            }
        }
        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }
    }

    sql += ` GROUP BY ${groupBy}`;

    if (orderBy) {
        sql += ` ORDER BY ${orderBy}`;
    }

    if (limit) {
        sql += ` LIMIT ${limit}`;
    }

    return { sql, params };
}
