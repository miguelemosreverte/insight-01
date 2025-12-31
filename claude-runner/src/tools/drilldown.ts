/**
 * Drilldown Tool for Claude Runner
 *
 * Performs recursive drill-down analysis on road data.
 * Enables hierarchical exploration from broad overviews to specific details.
 */

import type { Entity } from '../memory/types.js';
import type { ToolResult, ToolContext } from './index.js';
import { queryTool } from './query.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Entity types that can be drilled into
 */
export type DrilldownEntityType = 'road' | 'state' | 'county' | 'event' | 'region';

/**
 * Input for the drilldown tool
 */
export interface DrilldownToolInput {
    /** Type of entity to drill into */
    entityType: DrilldownEntityType;
    /** Entity identifier */
    entityId: string;
    /** How deep to drill */
    depth?: number;
    /** Event type filter */
    eventType?: 'closure' | 'roadwork' | 'incident';
    /** Maximum results per level */
    limit?: number;
}

/**
 * Output from the drilldown tool
 */
export interface DrilldownToolOutput {
    /** Entity that was drilled into */
    entity: DrilldownEntity;
    /** Summary statistics */
    summary: DrilldownSummary;
    /** Child entities discovered */
    children: DrilldownChild[];
    /** Suggested next drill-downs */
    suggestions: DrilldownSuggestion[];
    /** Raw data rows */
    data: Record<string, unknown>[];
}

/**
 * Entity information
 */
export interface DrilldownEntity {
    type: DrilldownEntityType;
    id: string;
    name: string;
    level: number;
}

/**
 * Summary statistics for a drill-down
 */
export interface DrilldownSummary {
    totalEvents: number;
    eventsByType: Record<string, number>;
    severityBreakdown: Record<string, number>;
    timeRange?: {
        earliest: string;
        latest: string;
    };
}

/**
 * Child entity discovered during drill-down
 */
export interface DrilldownChild {
    type: DrilldownEntityType;
    id: string;
    name: string;
    eventCount: number;
    topMetric?: number;
}

/**
 * Suggested next drill-down action
 */
export interface DrilldownSuggestion {
    action: string;
    description: string;
    entityType: DrilldownEntityType;
    entityId: string;
    priority: number;
}

// =============================================================================
// Drill-down Hierarchy
// =============================================================================

/**
 * Drill-down hierarchy configuration
 */
const DRILL_HIERARCHY: Record<DrilldownEntityType, {
    childTypes: DrilldownEntityType[];
    groupByField: string;
    nameField: string;
}> = {
    region: {
        childTypes: ['state'],
        groupByField: 'state',
        nameField: 'state',
    },
    state: {
        childTypes: ['county', 'road'],
        groupByField: 'county',
        nameField: 'county',
    },
    county: {
        childTypes: ['road'],
        groupByField: 'road_name',
        nameField: 'road_name',
    },
    road: {
        childTypes: ['event'],
        groupByField: 'id',
        nameField: 'description',
    },
    event: {
        childTypes: [],
        groupByField: 'id',
        nameField: 'description',
    },
};

// =============================================================================
// Drilldown Tool Implementation
// =============================================================================

/**
 * Perform drill-down analysis on an entity
 */
export async function drilldownTool(
    input: DrilldownToolInput,
    context: ToolContext
): Promise<ToolResult<DrilldownToolOutput>> {
    const startTime = Date.now();
    const { entityType, entityId, depth = 1, eventType, limit = 20 } = input;

    try {
        // Get hierarchy configuration
        const config = DRILL_HIERARCHY[entityType];
        if (!config) {
            return {
                success: false,
                error: `Unknown entity type: ${entityType}`,
                durationMs: Date.now() - startTime,
            };
        }

        // Build and execute the main query
        const whereClause = buildWhereClause(entityType, entityId, eventType);
        const mainQuery = `
            SELECT *
            FROM road_events
            WHERE ${whereClause}
            ORDER BY start_time DESC
            LIMIT ${limit}
        `;

        const mainResult = await queryTool(
            { sql: mainQuery, limit },
            context
        );

        if (!mainResult.success || !mainResult.data) {
            return {
                success: false,
                error: mainResult.error ?? 'Query failed',
                durationMs: Date.now() - startTime,
            };
        }

        const data = mainResult.data.rows;

        // Calculate summary statistics
        const summary = calculateSummary(data);

        // Get child entities
        const children = await getChildEntities(
            entityType,
            entityId,
            eventType,
            config.childTypes[0],
            limit,
            context
        );

        // Generate suggestions
        const suggestions = generateSuggestions(entityType, entityId, children, summary);

        // Extract entities
        const entities = extractEntities(data, entityType, entityId);

        return {
            success: true,
            data: {
                entity: {
                    type: entityType,
                    id: entityId,
                    name: entityId,
                    level: getEntityLevel(entityType),
                },
                summary,
                children,
                suggestions,
                data,
            },
            entities,
            durationMs: Date.now() - startTime,
        };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            success: false,
            error: `Drilldown failed: ${message}`,
            durationMs: Date.now() - startTime,
        };
    }
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Build WHERE clause based on entity type
 */
function buildWhereClause(
    entityType: DrilldownEntityType,
    entityId: string,
    eventType?: string
): string {
    const conditions: string[] = [];

    switch (entityType) {
        case 'region':
            // No filter for region (all data)
            break;
        case 'state':
            conditions.push(`state = '${escapeSql(entityId)}'`);
            break;
        case 'county':
            conditions.push(`county = '${escapeSql(entityId)}'`);
            break;
        case 'road':
            conditions.push(`road_name = '${escapeSql(entityId)}'`);
            break;
        case 'event':
            conditions.push(`id = '${escapeSql(entityId)}'`);
            break;
    }

    if (eventType) {
        conditions.push(`event_type = '${escapeSql(eventType)}'`);
    }

    return conditions.length > 0 ? conditions.join(' AND ') : '1=1';
}

/**
 * Escape SQL string (basic protection - use parameterized queries in production)
 */
function escapeSql(value: string): string {
    return value.replace(/'/g, "''");
}

/**
 * Calculate summary statistics from data
 */
function calculateSummary(data: Record<string, unknown>[]): DrilldownSummary {
    const totalEvents = data.length;
    const eventsByType: Record<string, number> = {};
    const severityBreakdown: Record<string, number> = {};

    let earliestDate: Date | null = null;
    let latestDate: Date | null = null;

    for (const row of data) {
        // Count by event type
        const eventType = String(row['event_type'] ?? 'unknown');
        eventsByType[eventType] = (eventsByType[eventType] ?? 0) + 1;

        // Count by severity
        const severity = String(row['severity'] ?? 'unknown');
        severityBreakdown[severity] = (severityBreakdown[severity] ?? 0) + 1;

        // Track time range
        const startTime = row['start_time'];
        if (typeof startTime === 'string') {
            const date = new Date(startTime);
            if (!earliestDate || date < earliestDate) earliestDate = date;
            if (!latestDate || date > latestDate) latestDate = date;
        }
    }

    return {
        totalEvents,
        eventsByType,
        severityBreakdown,
        timeRange: earliestDate && latestDate ? {
            earliest: earliestDate.toISOString(),
            latest: latestDate.toISOString(),
        } : undefined,
    };
}

/**
 * Get child entities for drill-down
 */
async function getChildEntities(
    parentType: DrilldownEntityType,
    parentId: string,
    eventType: string | undefined,
    childType: DrilldownEntityType | undefined,
    limit: number,
    context: ToolContext
): Promise<DrilldownChild[]> {
    if (!childType) {
        return [];
    }

    const config = DRILL_HIERARCHY[childType];
    const whereClause = buildWhereClause(parentType, parentId, eventType);

    const query = `
        SELECT
            ${config.groupByField} as id,
            ${config.nameField} as name,
            COUNT(*) as event_count
        FROM road_events
        WHERE ${whereClause}
        GROUP BY ${config.groupByField}
        ORDER BY event_count DESC
        LIMIT ${limit}
    `;

    try {
        const result = await queryTool({ sql: query, limit }, context);

        if (!result.success || !result.data) {
            return [];
        }

        return result.data.rows.map((row) => ({
            type: childType,
            id: String(row['id'] ?? ''),
            name: String(row['name'] ?? row['id'] ?? ''),
            eventCount: Number(row['event_count'] ?? 0),
        }));
    } catch {
        return [];
    }
}

/**
 * Generate drill-down suggestions
 */
function generateSuggestions(
    entityType: DrilldownEntityType,
    entityId: string,
    children: DrilldownChild[],
    summary: DrilldownSummary
): DrilldownSuggestion[] {
    const suggestions: DrilldownSuggestion[] = [];

    // Suggest drilling into top children
    if (children.length > 0) {
        const topChild = children[0];
        suggestions.push({
            action: `Explore ${topChild.name}`,
            description: `This has the highest event count (${topChild.eventCount} events)`,
            entityType: topChild.type,
            entityId: topChild.id,
            priority: 1,
        });
    }

    // Suggest filtering by dominant event type
    const eventTypes = Object.entries(summary.eventsByType);
    if (eventTypes.length > 1) {
        const [topType, count] = eventTypes.sort((a, b) => b[1] - a[1])[0];
        suggestions.push({
            action: `Focus on ${topType}s`,
            description: `${topType} events are most common (${count} of ${summary.totalEvents})`,
            entityType,
            entityId: `${entityId}:${topType}`,
            priority: 2,
        });
    }

    // Suggest high severity analysis
    const highSeverity = (summary.severityBreakdown['4'] ?? 0) + (summary.severityBreakdown['5'] ?? 0);
    if (highSeverity > 0) {
        suggestions.push({
            action: 'Analyze high severity events',
            description: `${highSeverity} events have severity 4 or higher`,
            entityType,
            entityId: `${entityId}:high-severity`,
            priority: 3,
        });
    }

    return suggestions.slice(0, 5);
}

/**
 * Extract entities from data
 */
function extractEntities(
    data: Record<string, unknown>[],
    entityType: DrilldownEntityType,
    entityId: string
): Entity[] {
    const entities: Entity[] = [
        { type: entityType, value: entityId },
    ];

    // Extract unique values from data
    const seen = new Set<string>();

    for (const row of data) {
        // Roads
        if (typeof row['road_name'] === 'string' && !seen.has(`road:${row['road_name']}`)) {
            entities.push({ type: 'road', value: row['road_name'] });
            seen.add(`road:${row['road_name']}`);
        }

        // States
        if (typeof row['state'] === 'string' && !seen.has(`state:${row['state']}`)) {
            entities.push({ type: 'state', value: row['state'] });
            seen.add(`state:${row['state']}`);
        }

        // Counties
        if (typeof row['county'] === 'string' && !seen.has(`county:${row['county']}`)) {
            entities.push({ type: 'county', value: row['county'] });
            seen.add(`county:${row['county']}`);
        }
    }

    return entities;
}

/**
 * Get the hierarchy level for an entity type
 */
function getEntityLevel(entityType: DrilldownEntityType): number {
    const levels: Record<DrilldownEntityType, number> = {
        region: 0,
        state: 1,
        county: 2,
        road: 3,
        event: 4,
    };
    return levels[entityType] ?? 0;
}
