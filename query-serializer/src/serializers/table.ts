/**
 * Table Serializer
 * Transforms query results into paginated table specifications.
 */

import type {
    TableSpec,
    TableColumn,
    RenderSpec,
    QueryResult,
    TableSerializerOptions,
} from '../types.js';
import { DEFAULT_LIMITS } from '../types.js';
import { sample } from '../sampling.js';

// Re-export the options type for convenience
export type { TableSerializerOptions } from '../types.js';

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Detect column type from a sample of values
 */
function detectColumnType(values: unknown[]): 'string' | 'number' | 'date' | 'link' {
    // Filter out nulls and undefined
    const validValues = values.filter((v) => v !== null && v !== undefined);

    if (validValues.length === 0) {
        return 'string';
    }

    // Check if all values are numbers
    if (validValues.every((v) => typeof v === 'number' || !isNaN(Number(v)))) {
        return 'number';
    }

    // Check if values look like dates (ISO 8601 or common date formats)
    // Be strict: only match if the value matches a known date pattern
    const datePatterns = [
        /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/, // ISO date/datetime
        /^\d{2}\/\d{2}\/\d{4}/, // US date format
        /^\d{2}-\d{2}-\d{4}/, // European date format
    ];
    if (validValues.every((v) => {
        const str = String(v);
        // Only consider it a date if it matches a known pattern
        return datePatterns.some((p) => p.test(str));
    })) {
        return 'date';
    }

    // Check if values look like URLs/links
    if (validValues.every((v) => {
        const str = String(v);
        return str.startsWith('http://') || str.startsWith('https://') || str.startsWith('/');
    })) {
        return 'link';
    }

    return 'string';
}

/**
 * Convert field name to human-readable label
 */
function fieldToLabel(field: string): string {
    return field
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Auto-detect columns from data
 */
function autoDetectColumns(data: QueryResult): TableColumn[] {
    if (data.length === 0) {
        return [];
    }

    // Get all unique keys from all rows
    const allKeys = new Set<string>();
    for (const row of data) {
        for (const key of Object.keys(row)) {
            allKeys.add(key);
        }
    }

    // Create columns with detected types
    const columns: TableColumn[] = [];
    for (const key of allKeys) {
        const sampleValues = data.slice(0, 10).map((row) => row[key]);
        const type = detectColumnType(sampleValues);

        columns.push({
            key,
            label: fieldToLabel(key),
            type,
            sortable: true,
        });
    }

    return columns;
}

/**
 * Create base render metadata for table
 */
function createMeta(
    totalRecords: number,
    sampledRecords: number | undefined,
    options: TableSerializerOptions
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
 * Sort data by a column
 */
function sortData(
    data: QueryResult,
    sortBy: string,
    direction: 'asc' | 'desc'
): QueryResult {
    return [...data].sort((a, b) => {
        const aVal = a[sortBy];
        const bVal = b[sortBy];

        // Handle nulls - always sort to end
        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

        // Compare values
        let comparison = 0;
        if (typeof aVal === 'number' && typeof bVal === 'number') {
            comparison = aVal - bVal;
        } else {
            comparison = String(aVal).localeCompare(String(bVal));
        }

        return direction === 'asc' ? comparison : -comparison;
    });
}

// =============================================================================
// Main Table Serializer
// =============================================================================

/**
 * Transform query results to a table specification
 *
 * @example
 * ```typescript
 * const result = toTable(queryResults, {
 *     title: 'Road Events',
 *     page: 1,
 *     pageSize: 25,
 *     sortBy: 'start_time',
 *     sortDirection: 'desc',
 * });
 * ```
 */
export function toTable(
    data: QueryResult,
    options: TableSerializerOptions = {}
): RenderSpec {
    const maxRows = options.maxRows ?? DEFAULT_LIMITS.maxTableRows;
    const pageSize = options.pageSize ?? 25;
    const page = options.page ?? 1;

    // Auto-detect columns if not provided
    const columns = options.columns ?? autoDetectColumns(data);

    // Sort data if requested
    let sortedData = data;
    if (options.sortBy) {
        sortedData = sortData(data, options.sortBy, options.sortDirection ?? 'asc');
    }

    // Calculate pagination
    const totalRecords = sortedData.length;
    const totalPages = Math.ceil(totalRecords / pageSize);
    const validPage = Math.max(1, Math.min(page, totalPages || 1));
    const startIndex = (validPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);

    // Get page of data
    let pageData = sortedData.slice(startIndex, endIndex);

    // Apply sampling if page exceeds max rows
    const sampleResult = sample(pageData, maxRows, 'first');
    pageData = sampleResult.data;

    // Build table spec
    const tableSpec: TableSpec = {
        columns,
        rows: pageData,
        pagination: {
            page: validPage,
            pageSize,
            total: totalRecords,
        },
    };

    // Add sort info if provided
    if (options.sortBy) {
        tableSpec.sortBy = {
            column: options.sortBy,
            direction: options.sortDirection ?? 'asc',
        };
    }

    return {
        type: 'table',
        meta: createMeta(
            totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: tableSpec,
    };
}

/**
 * Create a simple table without pagination
 */
export function toSimpleTable(
    data: QueryResult,
    options: Omit<TableSerializerOptions, 'page' | 'pageSize'> = {}
): RenderSpec {
    const maxRows = options.maxRows ?? DEFAULT_LIMITS.maxTableRows;
    const sampleResult = sample(data, maxRows, 'first');

    const columns = options.columns ?? autoDetectColumns(sampleResult.data);

    let rows = sampleResult.data;
    if (options.sortBy) {
        rows = sortData(rows, options.sortBy, options.sortDirection ?? 'asc');
    }

    const tableSpec: TableSpec = {
        columns,
        rows,
    };

    if (options.sortBy) {
        tableSpec.sortBy = {
            column: options.sortBy,
            direction: options.sortDirection ?? 'asc',
        };
    }

    return {
        type: 'table',
        meta: createMeta(
            sampleResult.totalRecords,
            sampleResult.wasSampled ? sampleResult.sampledRecords : undefined,
            options
        ),
        data: tableSpec,
    };
}
