/**
 * Road Intelligence Platform - Table Component
 * Data table with sorting and pagination
 */

import type { TableSpec, TableColumn, TablePagination } from '../types';
import { escapeHtml, generateId, formatNumber } from '../render';

// =============================================================================
// Table Rendering
// =============================================================================

/**
 * Render a table to HTML string
 */
export function renderTableToHtml(spec: TableSpec, tableId?: string): string {
    const id = tableId || generateId('table');

    const headerHtml = renderTableHeader(spec.columns, spec.sortBy);
    const bodyHtml = renderTableBody(spec.columns, spec.rows);
    const paginationHtml = spec.pagination ? renderPagination(spec.pagination, id) : '';

    return `<div class="ri-table" id="${escapeHtml(id)}">
    <div class="ri-table__wrapper">
        <table class="ri-table__table">
            <thead class="ri-table__thead">
                ${headerHtml}
            </thead>
            <tbody class="ri-table__tbody">
                ${bodyHtml}
            </tbody>
        </table>
    </div>
    ${paginationHtml}
</div>`;
}

/**
 * Render a table to a DOM container
 */
export function renderTable(container: HTMLElement, spec: TableSpec, tableId?: string): void {
    const html = renderTableToHtml(spec, tableId);
    container.innerHTML = html;
}

// =============================================================================
// Table Header
// =============================================================================

/**
 * Render the table header row
 */
function renderTableHeader(
    columns: TableColumn[],
    sortBy?: { column: string; direction: 'asc' | 'desc' }
): string {
    const cells = columns.map(col => {
        const isSorted = sortBy?.column === col.key;
        const sortDirection = isSorted ? sortBy.direction : null;
        const sortableClass = col.sortable ? 'ri-table__th--sortable' : '';
        const sortedClass = isSorted ? `ri-table__th--sorted-${sortDirection}` : '';
        const widthStyle = col.width ? ` style="width: ${escapeHtml(col.width)}"` : '';

        const sortIcon = col.sortable ? renderSortIcon(sortDirection) : '';

        return `<th class="ri-table__th ${sortableClass} ${sortedClass}" data-column="${escapeHtml(col.key)}"${widthStyle}>
            <span class="ri-table__th-content">
                <span class="ri-table__th-label">${escapeHtml(col.label)}</span>
                ${sortIcon}
            </span>
        </th>`;
    }).join('\n                ');

    return `<tr class="ri-table__tr">\n                ${cells}\n            </tr>`;
}

/**
 * Render the sort icon for sortable columns
 */
function renderSortIcon(direction: 'asc' | 'desc' | null): string {
    if (direction === 'asc') {
        return `<span class="ri-table__sort-icon">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M6 2L10 7H2L6 2Z"/>
            </svg>
        </span>`;
    } else if (direction === 'desc') {
        return `<span class="ri-table__sort-icon">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M6 10L2 5H10L6 10Z"/>
            </svg>
        </span>`;
    }

    return `<span class="ri-table__sort-icon ri-table__sort-icon--inactive">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 1L9 5H3L6 1Z"/>
            <path d="M6 11L3 7H9L6 11Z"/>
        </svg>
    </span>`;
}

// =============================================================================
// Table Body
// =============================================================================

/**
 * Render the table body rows
 */
function renderTableBody(
    columns: TableColumn[],
    rows: Record<string, unknown>[]
): string {
    if (rows.length === 0) {
        return `<tr class="ri-table__tr ri-table__tr--empty">
            <td class="ri-table__td" colspan="${columns.length}">
                <div class="ri-table__empty">
                    <div class="ri-table__empty-icon">
                        <svg width="48" height="48" viewBox="0 0 48 48" fill="currentColor" opacity="0.3">
                            <path d="M8 8h32v32H8V8zm4 4v24h24V12H12z"/>
                            <path d="M14 18h20v2H14zM14 24h20v2H14zM14 30h12v2H14z"/>
                        </svg>
                    </div>
                    <div class="ri-table__empty-text">No data available</div>
                </div>
            </td>
        </tr>`;
    }

    return rows.map((row, rowIndex) => {
        const cells = columns.map(col => {
            const value = row[col.key];
            const formattedValue = formatCellValue(value, col.type);
            const cellClass = `ri-table__td ri-table__td--${col.type}`;

            return `<td class="${cellClass}">${formattedValue}</td>`;
        }).join('\n                ');

        return `<tr class="ri-table__tr" data-row="${rowIndex}">\n                ${cells}\n            </tr>`;
    }).join('\n            ');
}

/**
 * Format a cell value based on its type
 */
function formatCellValue(value: unknown, type: TableColumn['type']): string {
    if (value === null || value === undefined) {
        return '<span class="ri-table__cell-empty">-</span>';
    }

    switch (type) {
        case 'number':
            if (typeof value === 'number') {
                return escapeHtml(formatNumber(value));
            }
            return escapeHtml(String(value));

        case 'date':
            if (value instanceof Date) {
                return escapeHtml(formatDate(value));
            }
            if (typeof value === 'string') {
                const date = new Date(value);
                if (!isNaN(date.getTime())) {
                    return escapeHtml(formatDate(date));
                }
            }
            return escapeHtml(String(value));

        case 'link':
            if (typeof value === 'object' && value !== null) {
                const linkObj = value as { href: string; text?: string };
                return `<a href="${escapeHtml(linkObj.href)}" class="ri-table__link" target="_blank" rel="noopener noreferrer">${escapeHtml(linkObj.text || linkObj.href)}</a>`;
            }
            if (typeof value === 'string') {
                return `<a href="${escapeHtml(value)}" class="ri-table__link" target="_blank" rel="noopener noreferrer">${escapeHtml(value)}</a>`;
            }
            return escapeHtml(String(value));

        case 'string':
        default:
            return escapeHtml(String(value));
    }
}

/**
 * Format a date for display
 */
function formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

// =============================================================================
// Pagination
// =============================================================================

/**
 * Render pagination controls
 */
function renderPagination(pagination: TablePagination, tableId: string): string {
    const { page, pageSize, total } = pagination;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(page * pageSize, total);

    const pageNumbers = generatePageNumbers(page, totalPages);

    const pagesHtml = pageNumbers.map(num => {
        if (num === '...') {
            return `<span class="ri-table__page-ellipsis">...</span>`;
        }
        const activeClass = num === page ? 'ri-table__page-btn--active' : '';
        return `<button class="ri-table__page-btn ${activeClass}" data-page="${num}">${num}</button>`;
    }).join('');

    return `<div class="ri-table__pagination">
        <div class="ri-table__pagination-info">
            Showing <strong>${start}</strong> to <strong>${end}</strong> of <strong>${total}</strong> results
        </div>
        <div class="ri-table__pagination-controls">
            <button class="ri-table__page-btn ri-table__page-btn--nav" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M10 12L6 8L10 4V12Z"/>
                </svg>
                <span class="ri-sr-only">Previous</span>
            </button>
            <div class="ri-table__page-numbers">
                ${pagesHtml}
            </div>
            <button class="ri-table__page-btn ri-table__page-btn--nav" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M6 4L10 8L6 12V4Z"/>
                </svg>
                <span class="ri-sr-only">Next</span>
            </button>
        </div>
    </div>`;
}

/**
 * Generate page numbers for pagination display
 */
function generatePageNumbers(current: number, total: number): (number | '...')[] {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages: (number | '...')[] = [];

    // Always show first page
    pages.push(1);

    if (current > 3) {
        pages.push('...');
    }

    // Show pages around current
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
        if (!pages.includes(i)) {
            pages.push(i);
        }
    }

    if (current < total - 2) {
        pages.push('...');
    }

    // Always show last page
    if (!pages.includes(total)) {
        pages.push(total);
    }

    return pages;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Get CSS styles for table component
 */
export function getTableStyles(): string {
    return `
.ri-table {
    background: var(--ri-color-background);
    border-radius: var(--ri-border-radius);
    box-shadow: var(--ri-shadow);
    overflow: hidden;
}

.ri-table__wrapper {
    overflow-x: auto;
}

.ri-table__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
}

.ri-table__th,
.ri-table__td {
    padding: 12px 16px;
    text-align: left;
    border-bottom: 1px solid var(--ri-color-border);
}

.ri-table__th {
    background: var(--ri-color-background-secondary);
    font-weight: 600;
    color: var(--ri-color-text);
    white-space: nowrap;
}

.ri-table__td {
    color: var(--ri-color-text);
}

.ri-table__tr:last-child .ri-table__td {
    border-bottom: none;
}

.ri-table__tr:hover .ri-table__td {
    background: var(--ri-color-background-secondary);
}

.ri-table__pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-top: 1px solid var(--ri-color-border);
    font-size: 14px;
    color: var(--ri-color-text-secondary);
}

.ri-table__page-btn {
    padding: 6px 10px;
    border: 1px solid var(--ri-color-border);
    background: var(--ri-color-background);
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
}

.ri-table__page-btn:hover:not(:disabled) {
    background: var(--ri-color-background-secondary);
    border-color: var(--ri-color-primary);
}

.ri-table__page-btn--active {
    background: var(--ri-color-primary);
    color: white;
    border-color: var(--ri-color-primary);
}

.ri-table__page-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}
`;
}
