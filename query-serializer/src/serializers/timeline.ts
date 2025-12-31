/**
 * Timeline Serializer
 * Transforms query results into timeline specifications for temporal visualization.
 */

import type {
    TimelineSpec,
    TimelineEvent,
    TimelineGroup,
    RenderSpec,
    QueryResult,
    TimelineSerializerOptions,
} from '../types.js';
import { DEFAULT_LIMITS, DEFAULT_COLORS } from '../types.js';
import { sample } from '../sampling.js';

// Re-export the options type for convenience
export type { TimelineSerializerOptions } from '../types.js';

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Parse a date string and return ISO 8601 format
 */
function parseDate(value: unknown): string | null {
    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value === 'string') {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
            return date.toISOString();
        }
        return null;
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    if (typeof value === 'number') {
        // Assume Unix timestamp
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
            return date.toISOString();
        }
    }

    return null;
}

/**
 * Extract string value from a field
 */
function extractString(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }
    return String(value);
}

/**
 * Get color from value or assign from palette
 */
function getColor(value: unknown, groupColors: Map<string, string>): string {
    if (typeof value === 'string' && value.startsWith('#')) {
        return value;
    }

    const groupKey = extractString(value);
    if (!groupColors.has(groupKey)) {
        const colorIndex = groupColors.size % DEFAULT_COLORS.length;
        groupColors.set(groupKey, DEFAULT_COLORS[colorIndex]);
    }

    return groupColors.get(groupKey)!;
}

/**
 * Calculate time range from events
 */
function calculateTimeRange(events: TimelineEvent[]): { start: string; end: string } {
    if (events.length === 0) {
        const now = new Date();
        return {
            start: now.toISOString(),
            end: now.toISOString(),
        };
    }

    let minTime = new Date(events[0].start).getTime();
    let maxTime = minTime;

    for (const event of events) {
        const startTime = new Date(event.start).getTime();
        minTime = Math.min(minTime, startTime);
        maxTime = Math.max(maxTime, startTime);

        if (event.end) {
            const endTime = new Date(event.end).getTime();
            maxTime = Math.max(maxTime, endTime);
        }
    }

    return {
        start: new Date(minTime).toISOString(),
        end: new Date(maxTime).toISOString(),
    };
}

/**
 * Create base render metadata for timeline
 */
function createMeta(
    totalRecords: number,
    sampledRecords: number | undefined,
    options: TimelineSerializerOptions
): RenderSpec['meta'] {
    return {
        title: options.title,
        description: options.description,
        generatedAt: new Date().toISOString(),
        queryTimeMs: options.queryTimeMs ?? 0,
        totalRecords,
        ...(sampledRecords !== undefined && sampledRecords < totalRecords
            ? { sampledRecords, truncated: true }
            : {}),
    };
}

/**
 * Build tooltip from template or field
 */
function buildTooltip(
    row: Record<string, unknown>,
    options: TimelineSerializerOptions
): string | undefined {
    if (options.tooltipTemplate) {
        // Simple template substitution
        return options.tooltipTemplate.replace(/\{\{(\w+)\}\}/g, (_, field) => {
            return extractString(row[field]);
        });
    }

    if (options.tooltipField) {
        return extractString(row[options.tooltipField]);
    }

    return undefined;
}

// =============================================================================
// Main Timeline Serializer
// =============================================================================

/**
 * Transform query results to a timeline specification
 *
 * @example
 * ```typescript
 * const result = toTimeline(queryResults, {
 *     idField: 'id',
 *     startField: 'start_time',
 *     endField: 'end_time',
 *     labelField: 'description',
 *     groupField: 'road_name',
 *     title: 'Road Events Timeline',
 * });
 * ```
 */
export function toTimeline(
    data: QueryResult,
    options: TimelineSerializerOptions
): RenderSpec {
    const maxEvents = options.maxEvents ?? DEFAULT_LIMITS.maxTimelineEvents;
    const sampleResult = sample(data, maxEvents, 'first');
    const rows = sampleResult.data;

    // Track group colors for consistency
    const groupColors = new Map<string, string>();

    // Track unique groups
    const groupsSet = new Set<string>();

    // Convert rows to timeline events
    const events: TimelineEvent[] = [];
    for (const row of rows) {
        const start = parseDate(row[options.startField]);
        if (!start) {
            continue; // Skip rows without valid start time
        }

        const id = extractString(row[options.idField]) || `event-${events.length}`;
        const label = extractString(row[options.labelField]) || id;
        const end = options.endField ? parseDate(row[options.endField]) : undefined;

        const event: TimelineEvent = {
            id,
            start,
            label,
        };

        if (end) {
            event.end = end;
        }

        // Handle grouping
        if (options.groupField && row[options.groupField]) {
            const groupId = extractString(row[options.groupField]);
            event.group = groupId;
            groupsSet.add(groupId);
        }

        // Handle color
        if (options.colorField) {
            event.color = getColor(row[options.colorField], groupColors);
        } else if (options.groupField) {
            event.color = getColor(row[options.groupField], groupColors);
        }

        // Handle tooltip
        const tooltip = buildTooltip(row, options);
        if (tooltip) {
            event.tooltip = tooltip;
        }

        events.push(event);
    }

    // Build groups array
    let groups: TimelineGroup[] | undefined;
    if (groupsSet.size > 0) {
        groups = Array.from(groupsSet).map((id) => ({
            id,
            label: id,
        }));
    }

    // Calculate time range
    const timeRange = calculateTimeRange(events);

    const timelineSpec: TimelineSpec = {
        timeRange,
        events,
        groups,
    };

    return {
        type: 'timeline',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: timelineSpec,
    };
}

/**
 * Create a simple timeline from events (without complex options)
 */
export function toSimpleTimeline(
    events: Array<{
        id: string;
        start: string;
        end?: string;
        label: string;
        group?: string;
    }>,
    options: Pick<TimelineSerializerOptions, 'title' | 'description' | 'maxEvents' | 'queryTimeMs'> = {}
): RenderSpec {
    const maxEvents = options.maxEvents ?? DEFAULT_LIMITS.maxTimelineEvents;
    const sampleResult = sample(events, maxEvents, 'first');

    const timelineEvents: TimelineEvent[] = sampleResult.data.map((e, idx) => ({
        id: e.id || `event-${idx}`,
        start: e.start,
        end: e.end,
        label: e.label,
        group: e.group,
    }));

    // Build groups
    const groupsSet = new Set(timelineEvents.map((e) => e.group).filter(Boolean) as string[]);
    const groups: TimelineGroup[] | undefined = groupsSet.size > 0
        ? Array.from(groupsSet).map((id) => ({ id, label: id }))
        : undefined;

    const timeRange = calculateTimeRange(timelineEvents);

    const timelineSpec: TimelineSpec = {
        timeRange,
        events: timelineEvents,
        groups,
    };

    return {
        type: 'timeline',
        meta: {
            title: options.title,
            description: options.description,
            generatedAt: new Date().toISOString(),
            queryTimeMs: options.queryTimeMs ?? 0,
            totalRecords: sampleResult.totalRecords,
            ...(sampleResult.wasSampled
                ? { sampledRecords: sampleResult.sampledRecords, truncated: true }
                : {}),
        },
        data: timelineSpec,
    };
}
