/**
 * Query Serializer - Public API
 *
 * Transforms SQL query results into render-ready formats for visualization.
 */

// Re-export types
export type {
    // Shared types
    RenderSpec,
    RenderMeta,
    RenderType,
    ChartSpec,
    ChartType,
    ChartDataset,
    MapSpec,
    MapLayer,
    MapLayerType,
    KpiSpec,
    KpiTrend,
    TimelineSpec,
    TimelineEvent,
    TimelineGroup,
    TableSpec,
    TableColumn,
    TablePagination,
    SamplingStrategy,
    SamplingLimits,
    // Serializer-specific types
    QueryResult,
    QueryResultRow,
    ChartSerializerOptions,
    MapSerializerOptions,
    KpiSerializerOptions,
    TableSerializerOptions,
    TimelineSerializerOptions,
    SerializeRequest,
    SerializeChartRequest,
    SerializeMapRequest,
    SerializeKpiRequest,
    SerializeTableRequest,
    SerializeTimelineRequest,
    SampleOptions,
    SampleResult,
} from './types.js';

export { DEFAULT_LIMITS, DEFAULT_COLORS, DEFAULT_MAP_STYLE } from './types.js';

// Re-export individual serializers
export { toBarChart, toLineChart, toPieChart, toDoughnutChart } from './serializers/chart.js';
export { toGeoJSON, toHeatmap, toCluster } from './serializers/map.js';
export { toKpi, toAggregateKpi } from './serializers/kpi.js';
export { toTable, toSimpleTable } from './serializers/table.js';
export { toTimeline, toSimpleTimeline } from './serializers/timeline.js';

// Re-export sampling utilities
export { sample, wouldSample, samplingRatio, sampleQueryResults } from './sampling.js';

// Import for internal use
import type {
    RenderSpec,
    SerializeRequest,
    QueryResult,
    ChartSerializerOptions,
    MapSerializerOptions,
    KpiSerializerOptions,
    TableSerializerOptions,
    TimelineSerializerOptions,
} from './types.js';

import { toBarChart, toLineChart, toPieChart, toDoughnutChart } from './serializers/chart.js';
import { toGeoJSON } from './serializers/map.js';
import { toKpi } from './serializers/kpi.js';
import { toTable } from './serializers/table.js';
import { toTimeline } from './serializers/timeline.js';

/**
 * Main serialization function that dispatches to the appropriate serializer
 * based on the request type.
 *
 * @example
 * ```typescript
 * // Create a bar chart
 * const spec = serialize({
 *     type: 'chart',
 *     chartType: 'bar',
 *     data: queryResults,
 *     options: {
 *         xField: 'road_name',
 *         yField: 'count',
 *         title: 'Road Events by Highway',
 *     },
 * });
 *
 * // Create a map
 * const mapSpec = serialize({
 *     type: 'map',
 *     data: queryResults,
 *     options: {
 *         latField: 'lat_start',
 *         lngField: 'lng_start',
 *         popupField: 'description',
 *     },
 * });
 *
 * // Create a KPI card
 * const kpiSpec = serialize({
 *     type: 'kpi',
 *     data: queryResults,
 *     options: {
 *         valueField: 'total',
 *         label: 'Total Events',
 *         format: 'number',
 *     },
 * });
 *
 * // Create a table
 * const tableSpec = serialize({
 *     type: 'table',
 *     data: queryResults,
 *     options: {
 *         page: 1,
 *         pageSize: 25,
 *     },
 * });
 *
 * // Create a timeline
 * const timelineSpec = serialize({
 *     type: 'timeline',
 *     data: queryResults,
 *     options: {
 *         idField: 'id',
 *         startField: 'start_time',
 *         labelField: 'description',
 *     },
 * });
 * ```
 */
export function serialize(request: SerializeRequest): RenderSpec {
    switch (request.type) {
        case 'chart':
            return serializeChart(request.chartType, request.data, request.options);

        case 'map':
            return toGeoJSON(request.data, request.options);

        case 'kpi':
            return toKpi(request.data, request.options);

        case 'table':
            return toTable(request.data, request.options);

        case 'timeline':
            return toTimeline(request.data, request.options);

        default:
            // TypeScript exhaustiveness check
            const _exhaustive: never = request;
            throw new Error(`Unknown serialize request type: ${(_exhaustive as SerializeRequest).type}`);
    }
}

/**
 * Internal chart serialization dispatcher
 */
function serializeChart(
    chartType: 'bar' | 'line' | 'pie' | 'doughnut',
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    switch (chartType) {
        case 'bar':
            return toBarChart(data, options);
        case 'line':
            return toLineChart(data, options);
        case 'pie':
            return toPieChart(data, options);
        case 'doughnut':
            return toDoughnutChart(data, options);
        default:
            const _exhaustive: never = chartType;
            throw new Error(`Unknown chart type: ${_exhaustive}`);
    }
}

/**
 * Convenience functions for direct serialization
 */

export function serializeBarChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    return toBarChart(data, options);
}

export function serializeLineChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    return toLineChart(data, options);
}

export function serializePieChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    return toPieChart(data, options);
}

export function serializeMap(
    data: QueryResult,
    options: MapSerializerOptions
): RenderSpec {
    return toGeoJSON(data, options);
}

export function serializeKpi(
    data: QueryResult,
    options: KpiSerializerOptions
): RenderSpec {
    return toKpi(data, options);
}

export function serializeTable(
    data: QueryResult,
    options: TableSerializerOptions = {}
): RenderSpec {
    return toTable(data, options);
}

export function serializeTimeline(
    data: QueryResult,
    options: TimelineSerializerOptions
): RenderSpec {
    return toTimeline(data, options);
}

/**
 * Alias exports for agent-workflow compatibility
 */
export const toChart = serializeBarChart;
export const toMap = serializeMap;

/**
 * Version information
 */
export const VERSION = '0.1.0';
