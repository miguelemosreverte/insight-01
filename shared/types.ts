/**
 * Road Intelligence Platform - Shared Types
 * These types are the contract between all components.
 * Any changes here must be coordinated across all agents.
 */

// =============================================================================
// Database Types
// =============================================================================

export type EventType = 'closure' | 'roadwork' | 'incident';
export type RoadClass = 'interstate' | 'highway' | 'arterial' | 'local';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type DataSource = 'wzdx' | '511' | 'synthetic';

export interface RoadEvent {
    id: string;
    event_type: EventType;
    road_name: string;
    road_class: RoadClass | null;
    state: string;
    county: string | null;

    // Geospatial
    lat_start: number;
    lng_start: number;
    lat_end: number | null;
    lng_end: number | null;
    geohash: string;

    // Temporal
    start_time: string;  // ISO 8601
    end_time: string | null;

    // Metadata
    description: string | null;
    severity: Severity | null;
    lanes_affected: number | null;
    source: DataSource;
    raw_data: string | null;

    // Timestamps
    created_at: string;
    updated_at: string;
}

// =============================================================================
// Render Specification Types
// =============================================================================

export type RenderType = 'chart' | 'map' | 'timeline' | 'kpi' | 'table';

export interface RenderMeta {
    title?: string;
    description?: string;
    generatedAt: string;        // ISO 8601
    queryTimeMs: number;
    totalRecords: number;
    sampledRecords?: number;    // If sampling was applied
    truncated?: boolean;        // If data was cut off
}

export interface RenderSpec {
    type: RenderType;
    meta: RenderMeta;
    data: ChartSpec | MapSpec | TimelineSpec | KpiSpec | TableSpec;
}

// =============================================================================
// Chart Types (Chart.js Compatible)
// =============================================================================

export type ChartType = 'bar' | 'line' | 'pie' | 'doughnut' | 'scatter';

export interface ChartDataset {
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
    fill?: boolean;
}

export interface ChartSpec {
    chartType: ChartType;
    labels: string[];
    datasets: ChartDataset[];
    options?: {
        responsive?: boolean;
        maintainAspectRatio?: boolean;
        indexAxis?: 'x' | 'y';
        scales?: Record<string, unknown>;
        plugins?: Record<string, unknown>;
    };
}

// =============================================================================
// Map Types (Leaflet Compatible)
// =============================================================================

export type MapLayerType = 'geojson' | 'heatmap' | 'cluster';

export interface MapLayer {
    type: MapLayerType;
    data: GeoJSON.FeatureCollection;
    style?: {
        color?: string;
        weight?: number;
        opacity?: number;
        fillColor?: string;
        fillOpacity?: number;
        radius?: number;
    };
    popup?: string;  // Handlebars-style template
}

export interface MapSpec {
    center: [number, number];  // [lat, lng]
    zoom: number;
    bounds?: [[number, number], [number, number]];
    layers: MapLayer[];
}

// =============================================================================
// Timeline Types
// =============================================================================

export interface TimelineEvent {
    id: string;
    start: string;  // ISO 8601
    end?: string;
    label: string;
    group?: string;
    color?: string;
    tooltip?: string;
}

export interface TimelineGroup {
    id: string;
    label: string;
}

export interface TimelineSpec {
    timeRange: {
        start: string;
        end: string;
    };
    events: TimelineEvent[];
    groups?: TimelineGroup[];
}

// =============================================================================
// KPI Types
// =============================================================================

export interface KpiTrend {
    direction: 'up' | 'down' | 'flat';
    value: number;
    label: string;  // e.g., "vs last week"
}

export interface KpiSpec {
    value: number | string;
    label: string;
    unit?: string;
    format?: 'number' | 'currency' | 'percentage';
    trend?: KpiTrend;
    sparkline?: number[];
}

// =============================================================================
// Table Types
// =============================================================================

export interface TableColumn {
    key: string;
    label: string;
    type: 'string' | 'number' | 'date' | 'link';
    sortable?: boolean;
    width?: string;
}

export interface TablePagination {
    page: number;
    pageSize: number;
    total: number;
}

export interface TableSpec {
    columns: TableColumn[];
    rows: Record<string, unknown>[];
    pagination?: TablePagination;
    sortBy?: {
        column: string;
        direction: 'asc' | 'desc';
    };
}

// =============================================================================
// Sampling Types
// =============================================================================

export type SamplingStrategy =
    | { type: 'random'; seed?: number }
    | { type: 'timeBucket'; buckets: number }
    | { type: 'geoBucket'; precision: number }
    | { type: 'topN'; n: number; orderBy: string }
    | { type: 'reservoir'; size: number };

export interface SamplingLimits {
    maxMapFeatures: number;
    maxChartPoints: number;
    maxTimelineEvents: number;
    maxTableRows: number;
    maxResponseSizeBytes: number;
}

export const DEFAULT_LIMITS: SamplingLimits = {
    maxMapFeatures: 10_000,
    maxChartPoints: 1_000,
    maxTimelineEvents: 500,
    maxTableRows: 100,
    maxResponseSizeBytes: 2_000_000,
};
