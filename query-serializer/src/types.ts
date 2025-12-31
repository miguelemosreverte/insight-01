/**
 * Query Serializer Types
 * Re-exports shared types and defines serializer-specific types.
 */

// Re-export all types from shared
export type {
    EventType,
    RoadClass,
    Severity,
    DataSource,
    RoadEvent,
    RenderType,
    RenderMeta,
    RenderSpec,
    ChartType,
    ChartDataset,
    ChartSpec,
    MapLayerType,
    MapLayer,
    MapSpec,
    TimelineEvent,
    TimelineGroup,
    TimelineSpec,
    KpiTrend,
    KpiSpec,
    TableColumn,
    TablePagination,
    TableSpec,
    SamplingStrategy,
    SamplingLimits,
} from '../../shared/types.js';

export { DEFAULT_LIMITS } from '../../shared/types.js';

// =============================================================================
// Serializer-Specific Types
// =============================================================================

/** Input data row - generic record from SQL query result */
export type QueryResultRow = Record<string, unknown>;

/** Generic query result data */
export type QueryResult = QueryResultRow[];

// =============================================================================
// Chart Serializer Options
// =============================================================================

export interface ChartSerializerOptions {
    /** Field to use for x-axis labels */
    xField: string;
    /** Field(s) to use for y-axis values */
    yField: string | string[];
    /** Chart title */
    title?: string;
    /** Description for the chart */
    description?: string;
    /** Custom dataset labels (when yField is an array) */
    datasetLabels?: string[];
    /** Custom colors for datasets */
    colors?: string[];
    /** Whether to fill area under line charts */
    fill?: boolean;
    /** Maximum number of data points before sampling */
    maxPoints?: number;
    /** Query execution time in milliseconds */
    queryTimeMs?: number;
}

// =============================================================================
// Map Serializer Options
// =============================================================================

export interface MapSerializerOptions {
    /** Field containing latitude */
    latField: string;
    /** Field containing longitude */
    lngField: string;
    /** Optional field for latitude end (for line features) */
    latEndField?: string;
    /** Optional field for longitude end (for line features) */
    lngEndField?: string;
    /** Field to use for popup content */
    popupField?: string;
    /** Popup template (handlebars-style) */
    popupTemplate?: string;
    /** Map title */
    title?: string;
    /** Description */
    description?: string;
    /** Layer type */
    layerType?: 'geojson' | 'heatmap' | 'cluster';
    /** Style options */
    style?: {
        color?: string;
        weight?: number;
        opacity?: number;
        fillColor?: string;
        fillOpacity?: number;
        radius?: number;
    };
    /** Maximum number of features before sampling */
    maxFeatures?: number;
    /** Query execution time in milliseconds */
    queryTimeMs?: number;
}

// =============================================================================
// KPI Serializer Options
// =============================================================================

export interface KpiSerializerOptions {
    /** Field containing the main KPI value */
    valueField: string;
    /** KPI label */
    label: string;
    /** Unit of measurement */
    unit?: string;
    /** Value format */
    format?: 'number' | 'currency' | 'percentage';
    /** Field for comparison value (for trend calculation) */
    compareField?: string;
    /** Label for trend comparison */
    trendLabel?: string;
    /** Fields for sparkline data */
    sparklineField?: string;
    /** Title for the KPI card */
    title?: string;
    /** Description */
    description?: string;
    /** Query execution time in milliseconds */
    queryTimeMs?: number;
}

// =============================================================================
// Sampling Options
// =============================================================================

export interface SampleOptions {
    /** Maximum number of records to return */
    limit: number;
    /** Sampling strategy */
    strategy?: 'random' | 'first' | 'reservoir' | 'systematic';
    /** Random seed for reproducible sampling */
    seed?: number;
}

export interface SampleResult<T> {
    /** Sampled data */
    data: T[];
    /** Total records before sampling */
    totalRecords: number;
    /** Number of records after sampling */
    sampledRecords: number;
    /** Whether sampling was applied */
    wasSampled: boolean;
}

// =============================================================================
// Main Serialize Options
// =============================================================================

export type SerializeType = 'chart' | 'map' | 'kpi' | 'table' | 'timeline';

export interface SerializeChartRequest {
    type: 'chart';
    chartType: 'bar' | 'line' | 'pie' | 'doughnut';
    data: QueryResult;
    options: ChartSerializerOptions;
}

export interface SerializeMapRequest {
    type: 'map';
    data: QueryResult;
    options: MapSerializerOptions;
}

export interface SerializeKpiRequest {
    type: 'kpi';
    data: QueryResult;
    options: KpiSerializerOptions;
}

// =============================================================================
// Table Serializer Options
// =============================================================================

export interface TableSerializerOptions {
    /** Column definitions - if not provided, columns are auto-detected */
    columns?: import('../../shared/types.js').TableColumn[];
    /** Title for the table */
    title?: string;
    /** Description */
    description?: string;
    /** Current page number (1-indexed) */
    page?: number;
    /** Number of rows per page */
    pageSize?: number;
    /** Maximum number of rows to include (for browser safety) */
    maxRows?: number;
    /** Column to sort by */
    sortBy?: string;
    /** Sort direction */
    sortDirection?: 'asc' | 'desc';
    /** Query execution time in milliseconds */
    queryTimeMs?: number;
}

export interface SerializeTableRequest {
    type: 'table';
    data: QueryResult;
    options: TableSerializerOptions;
}

// =============================================================================
// Timeline Serializer Options
// =============================================================================

export interface TimelineSerializerOptions {
    /** Field containing the event ID */
    idField: string;
    /** Field containing start time (ISO 8601) */
    startField: string;
    /** Field containing end time (ISO 8601), optional */
    endField?: string;
    /** Field for event label */
    labelField: string;
    /** Field for grouping events (e.g., by road, by type) */
    groupField?: string;
    /** Field for event color, or a static color */
    colorField?: string;
    /** Field for tooltip content */
    tooltipField?: string;
    /** Tooltip template (handlebars-style) */
    tooltipTemplate?: string;
    /** Title for the timeline */
    title?: string;
    /** Description */
    description?: string;
    /** Maximum number of events (for browser safety) */
    maxEvents?: number;
    /** Query execution time in milliseconds */
    queryTimeMs?: number;
}

export interface SerializeTimelineRequest {
    type: 'timeline';
    data: QueryResult;
    options: TimelineSerializerOptions;
}

export type SerializeRequest =
    | SerializeChartRequest
    | SerializeMapRequest
    | SerializeKpiRequest
    | SerializeTableRequest
    | SerializeTimelineRequest;

// =============================================================================
// Color Palette
// =============================================================================

/** Default color palette for charts */
export const DEFAULT_COLORS = [
    '#3b82f6', // blue
    '#ef4444', // red
    '#22c55e', // green
    '#f59e0b', // amber
    '#8b5cf6', // violet
    '#06b6d4', // cyan
    '#ec4899', // pink
    '#84cc16', // lime
    '#f97316', // orange
    '#6366f1', // indigo
];

/** Default style for map layers */
export const DEFAULT_MAP_STYLE = {
    color: '#3b82f6',
    weight: 2,
    opacity: 0.8,
    fillColor: '#3b82f6',
    fillOpacity: 0.4,
    radius: 6,
};
