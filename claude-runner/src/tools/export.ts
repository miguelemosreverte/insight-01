/**
 * Export Tool for Claude Runner
 *
 * Exports visualizations and data to files (HTML, JSON, CSV).
 * Handles file writing with proper safety checks.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { Artifact } from '../memory/types.js';
import type { ToolResult, ToolContext } from './index.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Supported export formats
 */
export type ExportFormat = 'html' | 'json' | 'csv';

/**
 * Input for the export tool
 */
export interface ExportToolInput {
    /** Export format */
    format: ExportFormat;
    /** Output file path (relative to cwd or absolute) */
    path: string;
    /** Data to export (for JSON/CSV) */
    data?: Record<string, unknown>[] | Record<string, unknown>;
    /** HTML content to export (for HTML) */
    html?: string;
    /** Title for the export */
    title?: string;
    /** Whether to create parent directories */
    createDirs?: boolean;
}

/**
 * Output from the export tool
 */
export interface ExportToolOutput {
    /** Full path to exported file */
    path: string;
    /** Export format used */
    format: ExportFormat;
    /** File size in bytes */
    size: number;
    /** Whether file was created or overwritten */
    created: boolean;
}

// =============================================================================
// Export Tool Implementation
// =============================================================================

/**
 * Export data or visualizations to file
 */
export async function exportTool(
    input: ExportToolInput,
    context: ToolContext
): Promise<ToolResult<ExportToolOutput>> {
    const startTime = Date.now();
    const { format, path: inputPath, data, html, title, createDirs = true } = input;

    // Check if file writes are allowed
    if (!context.allowFileWrites) {
        return {
            success: false,
            error: 'File writes are not allowed in this context (dry run mode)',
            durationMs: Date.now() - startTime,
        };
    }

    try {
        // Resolve and validate path
        const outputPath = resolvePath(inputPath, context.cwd);
        const validation = validatePath(outputPath, context.cwd);

        if (!validation.valid) {
            return {
                success: false,
                error: validation.error,
                durationMs: Date.now() - startTime,
            };
        }

        // Ensure correct extension
        const finalPath = ensureExtension(outputPath, format);

        // Create parent directories if needed
        if (createDirs) {
            const dir = dirname(finalPath);
            if (!existsSync(dir)) {
                await mkdir(dir, { recursive: true });
            }
        }

        // Check if file already exists
        const fileExists = existsSync(finalPath);

        // Generate content based on format
        let content: string;
        switch (format) {
            case 'html':
                content = generateHtmlContent(html, data, title);
                break;
            case 'json':
                content = generateJsonContent(data);
                break;
            case 'csv':
                content = generateCsvContent(data);
                break;
            default:
                return {
                    success: false,
                    error: `Unsupported format: ${format}`,
                    durationMs: Date.now() - startTime,
                };
        }

        // Write file
        await writeFile(finalPath, content, 'utf-8');
        const size = Buffer.byteLength(content, 'utf-8');

        // Report progress
        context.onProgress?.(`Exported to ${finalPath} (${formatSize(size)})`);

        // Create artifact reference
        const artifact: Artifact = {
            id: randomUUID(),
            type: 'file',
            title: title ?? `Export (${format})`,
            path: finalPath,
        };

        return {
            success: true,
            data: {
                path: finalPath,
                format,
                size,
                created: !fileExists,
            },
            artifacts: [artifact],
            durationMs: Date.now() - startTime,
        };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            success: false,
            error: `Export failed: ${message}`,
            durationMs: Date.now() - startTime,
        };
    }
}

// =============================================================================
// Path Handling
// =============================================================================

/**
 * Resolve path relative to working directory
 */
function resolvePath(inputPath: string, cwd: string): string {
    if (inputPath.startsWith('/')) {
        return resolve(inputPath);
    }
    return resolve(cwd, inputPath);
}

/**
 * Validate output path for safety
 */
function validatePath(path: string, cwd: string): { valid: boolean; error?: string } {
    // Prevent path traversal attacks
    const resolved = resolve(path);

    // Must be within cwd or a subdirectory
    if (!resolved.startsWith(cwd) && !resolved.startsWith('/tmp')) {
        // Allow writing to paths that are explicitly specified
        // but warn about it
        console.warn(`[Export] Writing outside cwd: ${resolved}`);
    }

    // Check for suspicious patterns
    if (resolved.includes('..')) {
        return { valid: false, error: 'Path contains invalid traversal' };
    }

    // Block sensitive paths
    const blockedPaths = ['/etc', '/usr', '/bin', '/sbin', '/var', '/root'];
    for (const blocked of blockedPaths) {
        if (resolved.startsWith(blocked)) {
            return { valid: false, error: `Cannot write to system path: ${blocked}` };
        }
    }

    return { valid: true };
}

/**
 * Ensure file has correct extension for format
 */
function ensureExtension(path: string, format: ExportFormat): string {
    const ext = extname(path).toLowerCase();
    const expected = `.${format}`;

    if (ext !== expected) {
        return `${path}${expected}`;
    }

    return path;
}

// =============================================================================
// Content Generation
// =============================================================================

/**
 * Generate HTML content for export
 */
function generateHtmlContent(
    html?: string,
    data?: Record<string, unknown>[] | Record<string, unknown>,
    title?: string
): string {
    if (html) {
        // If HTML is a fragment, wrap it in a document
        if (!html.trim().toLowerCase().startsWith('<!doctype')) {
            return wrapHtmlDocument(html, title);
        }
        return html;
    }

    // Generate HTML from data
    if (data) {
        const dataHtml = generateDataHtml(data);
        return wrapHtmlDocument(dataHtml, title);
    }

    return wrapHtmlDocument('<p>No content</p>', title);
}

/**
 * Wrap HTML content in a full document
 */
function wrapHtmlDocument(content: string, title?: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title ?? 'Road Intelligence Export')}</title>
    <style>
        :root {
            --color-primary: #3b82f6;
            --color-text: #1f2937;
            --color-bg: #ffffff;
            --color-border: #e5e7eb;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            padding: 24px;
            font-family: system-ui, -apple-system, sans-serif;
            color: var(--color-text);
            background: var(--color-bg);
            line-height: 1.5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        h1 {
            margin: 0 0 24px;
            font-size: 24px;
            font-weight: 600;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 16px 0;
        }
        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid var(--color-border);
        }
        th {
            background: #f9fafb;
            font-weight: 600;
        }
        tr:hover {
            background: #f9fafb;
        }
        .meta {
            margin-top: 24px;
            padding-top: 16px;
            border-top: 1px solid var(--color-border);
            font-size: 14px;
            color: #6b7280;
        }
    </style>
</head>
<body>
    <div class="container">
        ${title ? `<h1>${escapeHtml(title)}</h1>` : ''}
        ${content}
        <div class="meta">
            <p>Generated by Road Intelligence Platform on ${new Date().toISOString()}</p>
        </div>
    </div>
</body>
</html>`;
}

/**
 * Generate HTML representation of data
 */
function generateDataHtml(data: Record<string, unknown>[] | Record<string, unknown>): string {
    if (Array.isArray(data)) {
        if (data.length === 0) {
            return '<p>No data to display</p>';
        }

        const columns = Object.keys(data[0]);
        const headerRow = columns.map((c) => `<th>${escapeHtml(formatHeader(c))}</th>`).join('');
        const bodyRows = data.map((row) => {
            const cells = columns.map((c) => `<td>${escapeHtml(formatValue(row[c]))}</td>`).join('');
            return `<tr>${cells}</tr>`;
        }).join('\n');

        return `<table>
            <thead><tr>${headerRow}</tr></thead>
            <tbody>${bodyRows}</tbody>
        </table>`;
    }

    // Single object
    const entries = Object.entries(data).map(([key, value]) =>
        `<tr><th>${escapeHtml(formatHeader(key))}</th><td>${escapeHtml(formatValue(value))}</td></tr>`
    ).join('\n');

    return `<table><tbody>${entries}</tbody></table>`;
}

/**
 * Generate JSON content for export
 */
function generateJsonContent(data?: Record<string, unknown>[] | Record<string, unknown>): string {
    return JSON.stringify(data ?? {}, null, 2);
}

/**
 * Generate CSV content for export
 */
function generateCsvContent(data?: Record<string, unknown>[] | Record<string, unknown>): string {
    if (!data) {
        return '';
    }

    const rows = Array.isArray(data) ? data : [data];

    if (rows.length === 0) {
        return '';
    }

    const columns = Object.keys(rows[0]);

    // Header row
    const header = columns.map(escapeCsv).join(',');

    // Data rows
    const dataRows = rows.map((row) =>
        columns.map((c) => escapeCsv(formatValue(row[c]))).join(',')
    );

    return [header, ...dataRows].join('\n');
}

// =============================================================================
// Utility Functions
// =============================================================================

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
 * Escape CSV field value
 */
function escapeCsv(value: string): string {
    // If value contains comma, quote, or newline, wrap in quotes
    if (/[,"\n\r]/.test(value)) {
        return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
}

/**
 * Format a column header for display
 */
function formatHeader(key: string): string {
    return key
        .replace(/_/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Format a value for display
 */
function formatValue(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }
    if (value instanceof Date) {
        return value.toISOString();
    }
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }
    return String(value);
}

/**
 * Format file size for display
 */
function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
