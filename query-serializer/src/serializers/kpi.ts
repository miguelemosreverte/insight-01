/**
 * KPI Serializer
 * Transforms query results into KPI card specifications.
 */

import type {
    KpiSpec,
    KpiTrend,
    RenderSpec,
    QueryResult,
    KpiSerializerOptions,
} from '../types.js';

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
 * Extract value as number or string
 */
function extractValue(value: unknown): number | string {
    if (typeof value === 'number') {
        return value;
    }
    if (typeof value === 'string') {
        // Try to parse as number first
        const parsed = parseFloat(value);
        if (!isNaN(parsed)) {
            return parsed;
        }
        return value;
    }
    if (value === null || value === undefined) {
        return 0;
    }
    return String(value);
}

/**
 * Calculate trend direction based on current and comparison values
 */
function calculateTrend(current: number, compare: number): KpiTrend['direction'] {
    const diff = current - compare;
    const threshold = Math.abs(compare) * 0.001; // 0.1% threshold for "flat"

    if (Math.abs(diff) <= threshold) {
        return 'flat';
    }
    return diff > 0 ? 'up' : 'down';
}

/**
 * Calculate trend percentage
 */
function calculateTrendValue(current: number, compare: number): number {
    if (compare === 0) {
        return current === 0 ? 0 : 100;
    }
    return Math.round(((current - compare) / Math.abs(compare)) * 1000) / 10;
}

/**
 * Create base render metadata for KPI
 */
function createMeta(
    totalRecords: number,
    options: KpiSerializerOptions
): RenderSpec['meta'] {
    return {
        title: options.title,
        description: options.description,
        generatedAt: new Date().toISOString(),
        queryTimeMs: options.queryTimeMs ?? 0,
        totalRecords,
    };
}

/**
 * Transform query results to a KPI card specification
 *
 * Expects data in one of these formats:
 * 1. Single row with value field: [{ value: 123 }]
 * 2. Single row with value and compare fields: [{ value: 123, compare: 100 }]
 * 3. Multiple rows for sparkline: [{ value: 10 }, { value: 20 }, ...]
 */
export function toKpi(
    data: QueryResult,
    options: KpiSerializerOptions
): RenderSpec {
    if (data.length === 0) {
        const emptySpec: KpiSpec = {
            value: 0,
            label: options.label,
            unit: options.unit,
            format: options.format,
        };

        return {
            type: 'kpi',
            meta: createMeta(0, options),
            data: emptySpec,
        };
    }

    // Get the main value from the first row
    const mainRow = data[0];
    const mainValue = extractValue(mainRow[options.valueField]);

    // Build the KPI spec
    const kpiSpec: KpiSpec = {
        value: mainValue,
        label: options.label,
        unit: options.unit,
        format: options.format,
    };

    // Calculate trend if compare field is provided
    if (options.compareField && mainRow[options.compareField] !== undefined) {
        const currentNum = typeof mainValue === 'number' ? mainValue : extractNumber(mainValue);
        const compareNum = extractNumber(mainRow[options.compareField]);

        kpiSpec.trend = {
            direction: calculateTrend(currentNum, compareNum),
            value: calculateTrendValue(currentNum, compareNum),
            label: options.trendLabel ?? 'vs previous',
        };
    }

    // Build sparkline if sparkline field is provided and we have multiple rows
    if (options.sparklineField && data.length > 1) {
        kpiSpec.sparkline = data.map((row) =>
            extractNumber(row[options.sparklineField!])
        );
    } else if (data.length > 1 && !options.sparklineField) {
        // If we have multiple rows but no sparkline field specified,
        // use the value field for sparkline data
        kpiSpec.sparkline = data.map((row) =>
            extractNumber(row[options.valueField])
        );
    }

    return {
        type: 'kpi',
        meta: createMeta(data.length, options),
        data: kpiSpec,
    };
}

/**
 * Create a KPI from aggregated data (count, sum, avg, etc.)
 */
export function toAggregateKpi(
    data: QueryResult,
    options: KpiSerializerOptions & {
        aggregation?: 'sum' | 'avg' | 'min' | 'max' | 'count';
    }
): RenderSpec {
    if (data.length === 0) {
        return toKpi(data, options);
    }

    const aggregation = options.aggregation ?? 'sum';
    const values = data.map((row) => extractNumber(row[options.valueField]));

    let aggregatedValue: number;
    switch (aggregation) {
        case 'sum':
            aggregatedValue = values.reduce((sum, v) => sum + v, 0);
            break;
        case 'avg':
            aggregatedValue = values.reduce((sum, v) => sum + v, 0) / values.length;
            break;
        case 'min':
            aggregatedValue = Math.min(...values);
            break;
        case 'max':
            aggregatedValue = Math.max(...values);
            break;
        case 'count':
            aggregatedValue = values.length;
            break;
    }

    // Create a synthetic row with the aggregated value
    const syntheticData = [{ [options.valueField]: aggregatedValue }];

    // If we want a sparkline with the original data
    if (data.length > 1) {
        const result = toKpi(syntheticData, options);
        (result.data as KpiSpec).sparkline = values;
        result.meta.totalRecords = data.length;
        return result;
    }

    return toKpi(syntheticData, options);
}
