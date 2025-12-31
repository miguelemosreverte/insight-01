/**
 * Render Tool for Claude Runner
 *
 * Renders query results as visualizations (charts, maps, tables, etc.).
 * Integrates with @road-intel/ui-components for HTML rendering.
 */

import { randomUUID } from 'node:crypto';
import type { Artifact } from '../memory/types.js';
import type { ToolResult, ToolContext } from './index.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Supported visualization types
 */
export type VisualizationType = 'chart' | 'map' | 'table' | 'timeline' | 'kpi';

/**
 * Chart type options
 */
export type ChartType = 'bar' | 'line' | 'pie' | 'doughnut' | 'scatter';

/**
 * Input for the render tool
 */
export interface RenderToolInput {
    /** Type of visualization to render */
    type: VisualizationType;
    /** Data to render */
    data: Record<string, unknown>[];
    /** Visualization options */
    options?: RenderOptions;
}

/**
 * Options for rendering
 */
export interface RenderOptions {
    /** Title for the visualization */
    title?: string;
    /** Description text */
    description?: string;
    /** Chart type (for chart visualizations) */
    chartType?: ChartType;
    /** X-axis field name */
    xField?: string;
    /** Y-axis field name */
    yField?: string;
    /** Latitude field (for maps) */
    latField?: string;
    /** Longitude field (for maps) */
    lngField?: string;
    /** Theme */
    theme?: 'light' | 'dark';
    /** Whether to generate standalone HTML */
    standalone?: boolean;
}

/**
 * Output from the render tool
 */
export interface RenderToolOutput {
    /** Generated HTML */
    html: string;
    /** Render specification object */
    spec: RenderSpec;
    /** Unique ID for this render */
    id: string;
}

/**
 * Render specification (compatible with ui-components)
 */
export interface RenderSpec {
    type: VisualizationType;
    meta: RenderMeta;
    data: unknown;
}

/**
 * Render metadata
 */
export interface RenderMeta {
    title?: string;
    description?: string;
    generatedAt: string;
    totalRecords: number;
}

// =============================================================================
// Render Tool Implementation
// =============================================================================

/**
 * Render data as a visualization
 */
export async function renderTool(
    input: RenderToolInput,
    context: ToolContext
): Promise<ToolResult<RenderToolOutput>> {
    const startTime = Date.now();
    const { type, data, options = {} } = input;

    try {
        // Generate render spec
        const spec = buildRenderSpec(type, data, options);

        // Try to use ui-components for HTML generation
        let html: string;
        try {
            const uiComponents = await import('@road-intel/ui-components');
            html = uiComponents.renderToHtml(spec as Parameters<typeof uiComponents.renderToHtml>[0], {
                standalone: options.standalone ?? false,
                includeStyles: true,
                includeScripts: true,
            });
        } catch {
            // Fallback to local rendering
            html = renderFallbackHtml(spec, options);
        }

        const id = randomUUID();

        // Create artifact
        const artifact: Artifact = {
            id,
            type: type as Artifact['type'],
            title: options.title ?? `${type} visualization`,
            data: spec,
            html,
        };

        return {
            success: true,
            data: {
                html,
                spec,
                id,
            },
            artifacts: [artifact],
            durationMs: Date.now() - startTime,
        };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            success: false,
            error: `Render failed: ${message}`,
            durationMs: Date.now() - startTime,
        };
    }
}

// =============================================================================
// Render Spec Building
// =============================================================================

/**
 * Build a RenderSpec from data and options
 */
function buildRenderSpec(
    type: VisualizationType,
    data: Record<string, unknown>[],
    options: RenderOptions
): RenderSpec {
    const meta: RenderMeta = {
        title: options.title,
        description: options.description,
        generatedAt: new Date().toISOString(),
        totalRecords: data.length,
    };

    switch (type) {
        case 'chart':
            return {
                type: 'chart',
                meta,
                data: buildChartData(data, options),
            };

        case 'map':
            return {
                type: 'map',
                meta,
                data: buildMapData(data, options),
            };

        case 'table':
            return {
                type: 'table',
                meta,
                data: buildTableData(data, options),
            };

        case 'timeline':
            return {
                type: 'timeline',
                meta,
                data: buildTimelineData(data, options),
            };

        case 'kpi':
            return {
                type: 'kpi',
                meta,
                data: buildKpiData(data, options),
            };

        default:
            throw new Error(`Unsupported visualization type: ${type}`);
    }
}

/**
 * Build chart data specification
 */
function buildChartData(data: Record<string, unknown>[], options: RenderOptions): unknown {
    const xField = options.xField ?? Object.keys(data[0] ?? {})[0] ?? 'label';
    const yField = options.yField ?? Object.keys(data[0] ?? {})[1] ?? 'value';

    const labels = data.map((row) => String(row[xField] ?? ''));
    const values = data.map((row) => Number(row[yField] ?? 0));

    return {
        chartType: options.chartType ?? 'bar',
        labels,
        datasets: [
            {
                label: yField,
                data: values,
                backgroundColor: generateColors(data.length, options.chartType ?? 'bar'),
            },
        ],
    };
}

/**
 * Build map data specification
 */
function buildMapData(data: Record<string, unknown>[], options: RenderOptions): unknown {
    const latField = options.latField ?? 'lat';
    const lngField = options.lngField ?? 'lng';

    // Extract coordinates
    const points = data
        .filter((row) => row[latField] !== undefined && row[lngField] !== undefined)
        .map((row) => ({
            lat: Number(row[latField]),
            lng: Number(row[lngField]),
            properties: row,
        }));

    // Calculate center
    if (points.length === 0) {
        return {
            center: [39.8283, -98.5795], // US center
            zoom: 4,
            layers: [],
        };
    }

    const avgLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
    const avgLng = points.reduce((sum, p) => sum + p.lng, 0) / points.length;

    return {
        center: [avgLat, avgLng],
        zoom: 8,
        layers: [
            {
                type: 'cluster',
                data: {
                    type: 'FeatureCollection',
                    features: points.map((p, i) => ({
                        type: 'Feature',
                        geometry: {
                            type: 'Point',
                            coordinates: [p.lng, p.lat],
                        },
                        properties: {
                            id: i,
                            ...p.properties,
                        },
                    })),
                },
            },
        ],
    };
}

/**
 * Build table data specification
 */
function buildTableData(data: Record<string, unknown>[], options: RenderOptions): unknown {
    if (data.length === 0) {
        return {
            columns: [],
            rows: [],
        };
    }

    const columns = Object.keys(data[0]).map((key) => ({
        key,
        label: formatColumnLabel(key),
        type: inferColumnType(data, key),
        sortable: true,
    }));

    return {
        columns,
        rows: data,
        pagination: {
            page: 1,
            pageSize: data.length,
            total: data.length,
        },
    };
}

/**
 * Build timeline data specification
 */
function buildTimelineData(data: Record<string, unknown>[], options: RenderOptions): unknown {
    const events = data.map((row, i) => ({
        id: String(row['id'] ?? i),
        start: String(row['start_time'] ?? row['start'] ?? new Date().toISOString()),
        end: row['end_time'] ?? row['end'] ? String(row['end_time'] ?? row['end']) : undefined,
        label: String(row['road_name'] ?? row['name'] ?? row['description'] ?? `Event ${i + 1}`),
        color: getEventColor(row),
    }));

    // Calculate time range
    const dates = events
        .flatMap((e) => [new Date(e.start), e.end ? new Date(e.end) : null])
        .filter((d): d is Date => d !== null);

    const minDate = dates.length > 0 ? new Date(Math.min(...dates.map((d) => d.getTime()))) : new Date();
    const maxDate = dates.length > 0 ? new Date(Math.max(...dates.map((d) => d.getTime()))) : new Date();

    return {
        timeRange: {
            start: minDate.toISOString(),
            end: maxDate.toISOString(),
        },
        events,
    };
}

/**
 * Build KPI data specification
 */
function buildKpiData(data: Record<string, unknown>[], options: RenderOptions): unknown {
    if (data.length === 0) {
        return {
            value: 0,
            label: options.title ?? 'No Data',
        };
    }

    const row = data[0];
    const valueField = Object.keys(row)[0] ?? 'value';
    const value = row[valueField];

    return {
        value: typeof value === 'number' ? value : String(value),
        label: formatColumnLabel(valueField),
        unit: undefined,
    };
}

// =============================================================================
// Fallback HTML Rendering
// =============================================================================

/**
 * Generate fallback HTML when ui-components is not available
 */
function renderFallbackHtml(spec: RenderSpec, options: RenderOptions): string {
    const theme = options.theme ?? 'light';
    const title = spec.meta.title ?? 'Road Intelligence Visualization';

    const content = renderSpecContent(spec);

    if (options.standalone) {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <style>
        ${getBaseStyles(theme)}
    </style>
</head>
<body>
    <div class="ri-container">
        ${content}
    </div>
</body>
</html>`;
    }

    return content;
}

/**
 * Render the content portion of a spec
 */
function renderSpecContent(spec: RenderSpec): string {
    const title = spec.meta.title ?? '';
    const description = spec.meta.description ?? '';

    return `
<div class="ri-visualization ri-${spec.type}">
    ${title ? `<h3 class="ri-title">${escapeHtml(title)}</h3>` : ''}
    ${description ? `<p class="ri-description">${escapeHtml(description)}</p>` : ''}
    <div class="ri-content">
        <pre class="ri-data">${escapeHtml(JSON.stringify(spec.data, null, 2))}</pre>
    </div>
    <div class="ri-meta">
        <small>Generated: ${spec.meta.generatedAt} | Records: ${spec.meta.totalRecords}</small>
    </div>
</div>`;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Generate colors for chart datasets
 */
function generateColors(count: number, chartType: ChartType): string | string[] {
    const colors = [
        '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
        '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
    ];

    if (chartType === 'pie' || chartType === 'doughnut') {
        return colors.slice(0, count);
    }

    return colors[0];
}

/**
 * Format a column key as a label
 */
function formatColumnLabel(key: string): string {
    return key
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Infer column type from data
 */
function inferColumnType(data: Record<string, unknown>[], key: string): string {
    for (const row of data) {
        const value = row[key];
        if (value === null || value === undefined) continue;

        if (typeof value === 'number') return 'number';
        if (typeof value === 'string') {
            if (/^\d{4}-\d{2}-\d{2}/.test(value)) return 'date';
            if (/^https?:\/\//.test(value)) return 'link';
        }
        break;
    }
    return 'string';
}

/**
 * Get color for an event based on type/severity
 */
function getEventColor(row: Record<string, unknown>): string {
    const eventType = row['event_type'] ?? row['type'];
    const severity = row['severity'];

    if (typeof severity === 'number') {
        if (severity >= 4) return '#ef4444'; // red
        if (severity >= 3) return '#f59e0b'; // orange
        if (severity >= 2) return '#3b82f6'; // blue
        return '#10b981'; // green
    }

    switch (eventType) {
        case 'closure': return '#ef4444';
        case 'roadwork': return '#f59e0b';
        case 'incident': return '#3b82f6';
        default: return '#6b7280';
    }
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text: string): string {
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
 * Get base CSS styles
 */
function getBaseStyles(theme: 'light' | 'dark'): string {
    const isDark = theme === 'dark';
    return `
        :root {
            --ri-bg: ${isDark ? '#1f2937' : '#ffffff'};
            --ri-text: ${isDark ? '#f3f4f6' : '#1f2937'};
            --ri-border: ${isDark ? '#374151' : '#e5e7eb'};
        }
        body {
            margin: 0;
            padding: 16px;
            font-family: system-ui, sans-serif;
            background: var(--ri-bg);
            color: var(--ri-text);
        }
        .ri-container {
            max-width: 1200px;
            margin: 0 auto;
        }
        .ri-visualization {
            background: var(--ri-bg);
            border: 1px solid var(--ri-border);
            border-radius: 8px;
            padding: 16px;
        }
        .ri-title {
            margin: 0 0 8px 0;
            font-size: 18px;
        }
        .ri-description {
            margin: 0 0 16px 0;
            opacity: 0.8;
        }
        .ri-data {
            background: ${isDark ? '#374151' : '#f3f4f6'};
            padding: 12px;
            border-radius: 4px;
            overflow: auto;
            font-size: 12px;
        }
        .ri-meta {
            margin-top: 12px;
            opacity: 0.6;
        }
    `;
}
