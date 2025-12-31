/**
 * Road Intelligence Platform - Chart Component
 * Wraps Chart.js for bar, line, pie, doughnut, and scatter charts
 */

import type { ChartSpec, ChartDataset } from '../types';
import { escapeHtml, generateId } from '../render';

// =============================================================================
// Default Colors
// =============================================================================

const DEFAULT_COLORS = [
    '#3b82f6', // Blue
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#8b5cf6', // Violet
    '#ec4899', // Pink
    '#06b6d4', // Cyan
    '#84cc16', // Lime
    '#f97316', // Orange
    '#6366f1', // Indigo
];

// =============================================================================
// Chart Rendering
// =============================================================================

/**
 * Render a chart to HTML string
 */
export function renderChartToHtml(spec: ChartSpec, chartId?: string): string {
    const id = chartId || generateId('chart');
    const canvasId = `${id}-canvas`;

    // Prepare chart configuration
    const config = prepareChartConfig(spec);
    const configJson = JSON.stringify(config, null, 2);

    return `<div class="ri-chart" data-type="${escapeHtml(spec.chartType)}" id="${escapeHtml(id)}">
    <div class="ri-chart__canvas-container">
        <canvas id="${escapeHtml(canvasId)}" class="ri-chart__canvas"></canvas>
    </div>
    <script>
(function() {
    const ctx = document.getElementById('${escapeHtml(canvasId)}');
    if (ctx && typeof Chart !== 'undefined') {
        new Chart(ctx, ${configJson});
    } else if (typeof Chart === 'undefined') {
        console.warn('Chart.js not loaded. Include Chart.js before this script.');
    }
})();
    </script>
</div>`;
}

/**
 * Render a chart to a DOM container
 */
export function renderChart(
    container: HTMLElement,
    spec: ChartSpec,
    chartId?: string
): void {
    const html = renderChartToHtml(spec, chartId);
    container.innerHTML = html;

    // Re-execute the script
    const script = container.querySelector('script');
    if (script) {
        const newScript = document.createElement('script');
        newScript.textContent = script.textContent;
        script.parentNode?.replaceChild(newScript, script);
    }
}

// =============================================================================
// Chart Configuration
// =============================================================================

interface ChartJsConfig {
    type: string;
    data: {
        labels: string[];
        datasets: ChartJsDataset[];
    };
    options: Record<string, unknown>;
}

interface ChartJsDataset {
    label: string;
    data: number[] | Array<{ x: number; y: number }>;
    backgroundColor?: string | string[];
    borderColor?: string | string[];
    borderWidth?: number;
    fill?: boolean;
    tension?: number;
    pointRadius?: number;
}

/**
 * Prepare Chart.js configuration from ChartSpec
 */
function prepareChartConfig(spec: ChartSpec): ChartJsConfig {
    const datasets = spec.datasets.map((dataset, index) => {
        return prepareDataset(dataset, spec.chartType, index);
    });

    const config: ChartJsConfig = {
        type: spec.chartType,
        data: {
            labels: spec.labels,
            datasets,
        },
        options: prepareOptions(spec),
    };

    return config;
}

/**
 * Prepare a single dataset for Chart.js
 */
function prepareDataset(
    dataset: ChartDataset,
    chartType: string,
    index: number
): ChartJsDataset {
    const color = DEFAULT_COLORS[index % DEFAULT_COLORS.length];

    const prepared: ChartJsDataset = {
        label: dataset.label,
        data: dataset.data,
    };

    // Handle colors based on chart type
    if (chartType === 'pie' || chartType === 'doughnut') {
        // For pie/doughnut, use array of colors
        prepared.backgroundColor = dataset.backgroundColor ||
            dataset.data.map((_, i) => DEFAULT_COLORS[i % DEFAULT_COLORS.length]);
        prepared.borderColor = dataset.borderColor || '#ffffff';
        prepared.borderWidth = dataset.borderWidth ?? 2;
    } else if (chartType === 'line') {
        // For line charts
        prepared.backgroundColor = dataset.backgroundColor || `${color}33`; // 20% opacity
        prepared.borderColor = dataset.borderColor || color;
        prepared.borderWidth = dataset.borderWidth ?? 2;
        prepared.fill = dataset.fill ?? false;
        prepared.tension = 0.3;
        prepared.pointRadius = 3;
    } else if (chartType === 'scatter') {
        // For scatter charts
        prepared.backgroundColor = dataset.backgroundColor || `${color}80`; // 50% opacity
        prepared.borderColor = dataset.borderColor || color;
        prepared.pointRadius = 6;
    } else {
        // For bar charts
        prepared.backgroundColor = dataset.backgroundColor || color;
        prepared.borderColor = dataset.borderColor || color;
        prepared.borderWidth = dataset.borderWidth ?? 0;
    }

    return prepared;
}

/**
 * Prepare Chart.js options
 */
function prepareOptions(spec: ChartSpec): Record<string, unknown> {
    const options: Record<string, unknown> = {
        responsive: spec.options?.responsive ?? true,
        maintainAspectRatio: spec.options?.maintainAspectRatio ?? false,
        plugins: {
            legend: {
                display: spec.datasets.length > 1 ||
                         spec.chartType === 'pie' ||
                         spec.chartType === 'doughnut',
                position: 'bottom',
            },
            tooltip: {
                enabled: true,
            },
            ...spec.options?.plugins,
        },
    };

    // Add scales for non-pie charts
    if (spec.chartType !== 'pie' && spec.chartType !== 'doughnut') {
        options.scales = {
            x: {
                grid: {
                    display: false,
                },
            },
            y: {
                beginAtZero: true,
                grid: {
                    color: '#e5e7eb',
                },
            },
            ...spec.options?.scales,
        };

        // Handle horizontal bar charts
        if (spec.options?.indexAxis === 'y') {
            options.indexAxis = 'y';
        }
    }

    return options;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Create a sparkline chart (mini chart for KPI cards)
 */
export function renderSparklineToHtml(
    data: number[],
    containerId: string,
    color: string = '#3b82f6'
): string {
    const canvasId = `${containerId}-sparkline`;

    const config = {
        type: 'line',
        data: {
            labels: data.map((_, i) => i.toString()),
            datasets: [{
                data,
                borderColor: color,
                borderWidth: 2,
                fill: true,
                backgroundColor: `${color}20`,
                tension: 0.4,
                pointRadius: 0,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
            },
            scales: {
                x: { display: false },
                y: { display: false },
            },
        },
    };

    const configJson = JSON.stringify(config);

    return `<div class="ri-kpi__sparkline" id="${escapeHtml(containerId)}">
    <canvas id="${escapeHtml(canvasId)}"></canvas>
    <script>
(function() {
    const ctx = document.getElementById('${escapeHtml(canvasId)}');
    if (ctx && typeof Chart !== 'undefined') {
        new Chart(ctx, ${configJson});
    }
})();
    </script>
</div>`;
}
