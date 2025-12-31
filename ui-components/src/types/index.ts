/**
 * Road Intelligence Platform - UI Component Types
 * Local copy of shared types for standalone compilation
 */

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
