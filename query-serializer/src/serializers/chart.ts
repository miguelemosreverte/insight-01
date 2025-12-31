/**
 * Chart Serializers
 * Transforms query results into Chart.js compatible specifications.
 */

import type {
    ChartSpec,
    RenderSpec,
    QueryResult,
    ChartSerializerOptions,
} from '../types.js';
import { DEFAULT_COLORS, DEFAULT_LIMITS } from '../types.js';
import { sample } from '../sampling.js';

/**
 * Extract numeric value from a field, handling various types
 */
function extractNumber(value: unknown): number {
    if (typeof value === 'number') {
        return value;
    }
    if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
}

/**
 * Extract string value from a field, handling various types
 */
function extractLabel(value: unknown): string {
    if (value === null || value === undefined) {
        return 'N/A';
    }
    return String(value);
}

/**
 * Create base render metadata
 */
function createMeta(
    totalRecords: number,
    sampledRecords: number | undefined,
    options: ChartSerializerOptions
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
 * Get colors for datasets
 */
function getColors(count: number, customColors?: string[]): string[] {
    if (customColors && customColors.length >= count) {
        return customColors.slice(0, count);
    }
    const colors: string[] = [];
    for (let i = 0; i < count; i++) {
        colors.push(DEFAULT_COLORS[i % DEFAULT_COLORS.length]);
    }
    return colors;
}

/**
 * Transform query results to a bar chart specification
 */
export function toBarChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    const maxPoints = options.maxPoints ?? DEFAULT_LIMITS.maxChartPoints;
    const sampleResult = sample(data, maxPoints, 'first');
    const rows = sampleResult.data;

    const yFields = Array.isArray(options.yField)
        ? options.yField
        : [options.yField];
    const colors = getColors(yFields.length, options.colors);

    const labels = rows.map((row) => extractLabel(row[options.xField]));
    const datasets = yFields.map((field, index) => ({
        label: options.datasetLabels?.[index] ?? field,
        data: rows.map((row) => extractNumber(row[field])),
        backgroundColor: colors[index],
        borderColor: colors[index],
        borderWidth: 1,
    }));

    const chartSpec: ChartSpec = {
        chartType: 'bar',
        labels,
        datasets,
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: yFields.length > 1,
                },
            },
        },
    };

    return {
        type: 'chart',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: chartSpec,
    };
}

/**
 * Transform query results to a line chart specification
 */
export function toLineChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    const maxPoints = options.maxPoints ?? DEFAULT_LIMITS.maxChartPoints;
    const sampleResult = sample(data, maxPoints, 'systematic');
    const rows = sampleResult.data;

    const yFields = Array.isArray(options.yField)
        ? options.yField
        : [options.yField];
    const colors = getColors(yFields.length, options.colors);

    const labels = rows.map((row) => extractLabel(row[options.xField]));
    const datasets = yFields.map((field, index) => ({
        label: options.datasetLabels?.[index] ?? field,
        data: rows.map((row) => extractNumber(row[field])),
        backgroundColor: colors[index],
        borderColor: colors[index],
        borderWidth: 2,
        fill: options.fill ?? false,
    }));

    const chartSpec: ChartSpec = {
        chartType: 'line',
        labels,
        datasets,
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: yFields.length > 1,
                },
            },
            scales: {
                y: {
                    beginAtZero: true,
                },
            },
        },
    };

    return {
        type: 'chart',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: chartSpec,
    };
}

/**
 * Transform query results to a pie chart specification
 */
export function toPieChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    const maxPoints = options.maxPoints ?? DEFAULT_LIMITS.maxChartPoints;
    const sampleResult = sample(data, maxPoints, 'first');
    const rows = sampleResult.data;

    // Pie charts only support single y field
    const yField = Array.isArray(options.yField)
        ? options.yField[0]
        : options.yField;
    const colors = getColors(rows.length, options.colors);

    const labels = rows.map((row) => extractLabel(row[options.xField]));
    const values = rows.map((row) => extractNumber(row[yField]));

    const chartSpec: ChartSpec = {
        chartType: 'pie',
        labels,
        datasets: [
            {
                label: options.datasetLabels?.[0] ?? yField,
                data: values,
                backgroundColor: colors,
                borderColor: '#ffffff',
                borderWidth: 2,
            },
        ],
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'right',
                },
            },
        },
    };

    return {
        type: 'chart',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: chartSpec,
    };
}

/**
 * Transform query results to a doughnut chart specification
 */
export function toDoughnutChart(
    data: QueryResult,
    options: ChartSerializerOptions
): RenderSpec {
    const result = toPieChart(data, options);
    (result.data as ChartSpec).chartType = 'doughnut';
    return result;
}
