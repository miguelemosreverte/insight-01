/**
 * Road Intelligence Platform - Main Render Dispatcher
 * Converts RenderSpec to HTML/DOM elements
 */

import type { RenderSpec, ChartSpec, MapSpec, KpiSpec, TableSpec, TimelineSpec } from './types';
import { renderChart, renderChartToHtml } from './components/chart';
import { renderMap, renderMapToHtml } from './components/map';
import { renderKpi, renderKpiToHtml } from './components/kpi';
import { renderTable, renderTableToHtml } from './components/table';
import { renderTimeline, renderTimelineToHtml } from './components/timeline';

// =============================================================================
// Types
// =============================================================================

export interface RenderOptions {
    theme?: 'light' | 'dark';
    interactive?: boolean;
    onEvent?: (event: RenderEvent) => void;
}

export interface RenderEvent {
    type: 'click' | 'hover' | 'zoom' | 'select';
    target: string;
    data?: unknown;
}

export interface RenderToHtmlOptions {
    includeStyles?: boolean;
    includeScripts?: boolean;
    standalone?: boolean;
}

// =============================================================================
// CDN URLs for external libraries
// =============================================================================

const CDN_URLS = {
    chartJs: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
    leafletCss: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    leafletJs: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    markerCluster: 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/leaflet.markercluster.js',
    markerClusterCss: 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.css',
    markerClusterDefaultCss: 'https://unpkg.com/leaflet.markercluster@1.4.1/dist/MarkerCluster.Default.css',
};

// =============================================================================
// Unique ID Generator
// =============================================================================

let idCounter = 0;

export function generateId(prefix: string = 'ri'): string {
    idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

// =============================================================================
// Main Render Function
// =============================================================================

/**
 * Render a RenderSpec to a DOM container
 */
export function render(
    container: HTMLElement | string,
    spec: RenderSpec,
    options: RenderOptions = {}
): void {
    const element = typeof container === 'string'
        ? document.querySelector<HTMLElement>(container)
        : container;

    if (!element) {
        throw new Error(`Container not found: ${container}`);
    }

    const html = renderToHtml(spec, {
        includeStyles: false,
        includeScripts: true,
        standalone: false,
    });

    element.innerHTML = html;

    // Execute any initialization scripts after DOM update
    executeScripts(element, spec, options);
}

/**
 * Execute initialization scripts for interactive components
 */
function executeScripts(
    container: HTMLElement,
    spec: RenderSpec,
    options: RenderOptions
): void {
    // Find script elements and execute them
    const scripts = container.querySelectorAll('script');
    scripts.forEach((script) => {
        const newScript = document.createElement('script');
        if (script.src) {
            newScript.src = script.src;
        } else {
            newScript.textContent = script.textContent;
        }
        script.parentNode?.replaceChild(newScript, script);
    });
}

// =============================================================================
// HTML String Rendering
// =============================================================================

/**
 * Render a RenderSpec to an HTML string
 */
export function renderToHtml(
    spec: RenderSpec,
    options: RenderToHtmlOptions = {}
): string {
    const {
        includeStyles = true,
        includeScripts = true,
        standalone = false,
    } = options;

    let content: string;

    switch (spec.type) {
        case 'chart':
            content = renderChartToHtml(spec.data as ChartSpec, generateId('chart'));
            break;
        case 'map':
            content = renderMapToHtml(spec.data as MapSpec, generateId('map'));
            break;
        case 'kpi':
            content = renderKpiToHtml(spec.data as KpiSpec);
            break;
        case 'timeline':
            content = renderTimelineToHtml(spec.data as TimelineSpec, generateId('timeline'));
            break;
        case 'table':
            content = renderTableToHtml(spec.data as TableSpec, generateId('table'));
            break;
        default:
            throw new Error(`Unknown render type: ${(spec as RenderSpec).type}`);
    }

    if (standalone) {
        return wrapStandalone(content, spec, { includeStyles, includeScripts });
    }

    return content;
}

/**
 * Wrap content in a full HTML document
 */
function wrapStandalone(
    content: string,
    spec: RenderSpec,
    options: { includeStyles: boolean; includeScripts: boolean }
): string {
    const { includeStyles, includeScripts } = options;

    const title = spec.meta.title || 'Road Intelligence Visualization';
    const needsChart = spec.type === 'chart';
    const needsMap = spec.type === 'map';

    const styles = includeStyles ? getStyles(needsMap) : '';
    const scripts = includeScripts ? getScripts(needsChart, needsMap) : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.leafletCss}">` : ''}
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.markerClusterCss}">` : ''}
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.markerClusterDefaultCss}">` : ''}
    <style>
${styles}
    </style>
</head>
<body>
    <div class="ri-container">
        ${content}
    </div>
    ${scripts}
</body>
</html>`;
}

/**
 * Get CSS styles for components
 */
function getStyles(includeMap: boolean = false): string {
    return `
/* Road Intelligence Base Styles */
:root {
    --ri-color-primary: #3b82f6;
    --ri-color-success: #10b981;
    --ri-color-warning: #f59e0b;
    --ri-color-danger: #ef4444;
    --ri-color-text: #1f2937;
    --ri-color-text-secondary: #6b7280;
    --ri-color-background: #ffffff;
    --ri-color-border: #e5e7eb;
    --ri-font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    --ri-border-radius: 8px;
    --ri-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

* {
    box-sizing: border-box;
}

body {
    margin: 0;
    padding: 16px;
    font-family: var(--ri-font-family);
    color: var(--ri-color-text);
    background-color: #f9fafb;
}

.ri-container {
    max-width: 1200px;
    margin: 0 auto;
}

/* Chart Styles */
.ri-chart {
    background: var(--ri-color-background);
    border-radius: var(--ri-border-radius);
    box-shadow: var(--ri-shadow);
    padding: 16px;
}

.ri-chart__title {
    margin: 0 0 16px 0;
    font-size: 18px;
    font-weight: 600;
    color: var(--ri-color-text);
}

.ri-chart__canvas-container {
    position: relative;
    width: 100%;
    height: 300px;
}

.ri-chart__canvas {
    width: 100% !important;
    height: 100% !important;
}

/* Map Styles */
.ri-map {
    background: var(--ri-color-background);
    border-radius: var(--ri-border-radius);
    box-shadow: var(--ri-shadow);
    overflow: hidden;
}

.ri-map__title {
    margin: 0;
    padding: 16px;
    font-size: 18px;
    font-weight: 600;
    color: var(--ri-color-text);
    border-bottom: 1px solid var(--ri-color-border);
}

.ri-map__container {
    width: 100%;
    height: 400px;
}

/* KPI Styles */
.ri-kpi {
    background: var(--ri-color-background);
    border-radius: var(--ri-border-radius);
    box-shadow: var(--ri-shadow);
    padding: 24px;
    text-align: center;
}

.ri-kpi__value {
    font-size: 36px;
    font-weight: 700;
    color: var(--ri-color-text);
    line-height: 1.2;
}

.ri-kpi__unit {
    font-size: 18px;
    font-weight: 400;
    color: var(--ri-color-text-secondary);
    margin-left: 4px;
}

.ri-kpi__label {
    font-size: 14px;
    color: var(--ri-color-text-secondary);
    margin-top: 8px;
}

.ri-kpi__trend {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: 12px;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
}

.ri-kpi__trend--up {
    background-color: #d1fae5;
    color: #065f46;
}

.ri-kpi__trend--down {
    background-color: #fee2e2;
    color: #991b1b;
}

.ri-kpi__trend--flat {
    background-color: #f3f4f6;
    color: #4b5563;
}

.ri-kpi__trend-icon {
    display: inline-block;
}

.ri-kpi__sparkline {
    margin-top: 16px;
    height: 40px;
}

.ri-kpi__sparkline canvas {
    width: 100% !important;
    height: 100% !important;
}
`;
}

/**
 * Get external script tags
 */
function getScripts(needsChart: boolean, needsMap: boolean): string {
    let scripts = '';

    if (needsChart) {
        scripts += `<script src="${CDN_URLS.chartJs}"></script>\n`;
    }

    if (needsMap) {
        scripts += `<script src="${CDN_URLS.leafletJs}"></script>\n`;
        scripts += `<script src="${CDN_URLS.markerCluster}"></script>\n`;
    }

    return scripts;
}

// =============================================================================
// Dashboard Rendering
// =============================================================================

export interface DashboardItem {
    spec: RenderSpec;
    width?: string;
    height?: string;
}

/**
 * Render multiple specs as a dashboard layout
 */
export function renderDashboard(
    items: DashboardItem[],
    options: RenderToHtmlOptions = {}
): string {
    const gridItems = items.map((item) => {
        const content = renderToHtml(item.spec, {
            includeStyles: false,
            includeScripts: true,
            standalone: false,
        });

        const width = item.width || '100%';
        const height = item.height || 'auto';

        return `<div class="ri-dashboard__item" style="width: ${width}; min-height: ${height};">
            ${content}
        </div>`;
    }).join('\n');

    const dashboardHtml = `<div class="ri-dashboard">
    <div class="ri-dashboard__grid">
        ${gridItems}
    </div>
</div>`;

    if (options.standalone) {
        const needsChart = items.some(i => i.spec.type === 'chart');
        const needsMap = items.some(i => i.spec.type === 'map');

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Road Intelligence Dashboard</title>
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.leafletCss}">` : ''}
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.markerClusterCss}">` : ''}
    ${needsMap ? `<link rel="stylesheet" href="${CDN_URLS.markerClusterDefaultCss}">` : ''}
    <style>
${getStyles(needsMap)}
${getDashboardStyles()}
    </style>
</head>
<body>
    ${dashboardHtml}
    ${getScripts(needsChart, needsMap)}
</body>
</html>`;
    }

    return dashboardHtml;
}

/**
 * Get dashboard-specific styles
 */
function getDashboardStyles(): string {
    return `
/* Dashboard Layout */
.ri-dashboard {
    padding: 16px;
}

.ri-dashboard__grid {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin: -8px;
}

.ri-dashboard__item {
    padding: 8px;
    box-sizing: border-box;
}

@media (max-width: 768px) {
    .ri-dashboard__item {
        width: 100% !important;
    }
}
`;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Escape HTML special characters
 */
export function escapeHtml(text: string): string {
    const escapeMap: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (char) => escapeMap[char]);
}

/**
 * Format a number for display
 */
export function formatNumber(value: number, format?: 'number' | 'currency' | 'percentage'): string {
    switch (format) {
        case 'currency':
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
            }).format(value);
        case 'percentage':
            return new Intl.NumberFormat('en-US', {
                style: 'percent',
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
            }).format(value / 100);
        default:
            return new Intl.NumberFormat('en-US').format(value);
    }
}
