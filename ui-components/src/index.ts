/**
 * Road Intelligence Platform - UI Components
 * Public API for rendering visualizations
 */

// =============================================================================
// Core Render Functions
// =============================================================================

export {
    render,
    renderToHtml,
    renderDashboard,
    generateId,
    escapeHtml,
    formatNumber,
} from './render';

export type {
    RenderOptions,
    RenderEvent,
    RenderToHtmlOptions,
    DashboardItem,
} from './render';

// =============================================================================
// Chart Component
// =============================================================================

export {
    renderChart,
    renderChartToHtml,
    renderSparklineToHtml,
} from './components/chart';

// =============================================================================
// Map Component
// =============================================================================

export {
    renderMap,
    renderMapToHtml,
    createPointFeature,
    createFeatureCollection,
    calculateBounds,
} from './components/map';

// =============================================================================
// KPI Component
// =============================================================================

export {
    renderKpi,
    renderKpiToHtml,
    renderKpiRow,
    getKpiRowStyles,
} from './components/kpi';

// =============================================================================
// Table Component
// =============================================================================

export {
    renderTable,
    renderTableToHtml,
    getTableStyles,
} from './components/table';

// =============================================================================
// Timeline Component
// =============================================================================

export {
    renderTimeline,
    renderTimelineToHtml,
    getTimelineStyles,
} from './components/timeline';

// =============================================================================
// Re-export Types
// =============================================================================

export type {
    RenderSpec,
    RenderMeta,
    RenderType,
    ChartSpec,
    ChartType,
    ChartDataset,
    MapSpec,
    MapLayer,
    MapLayerType,
    TimelineSpec,
    TimelineEvent,
    TimelineGroup,
    KpiSpec,
    KpiTrend,
    TableSpec,
    TableColumn,
    TablePagination,
} from './types';
