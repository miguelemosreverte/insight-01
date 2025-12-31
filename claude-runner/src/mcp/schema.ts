/**
 * MCP Tool JSON Schemas for Claude Runner
 *
 * Defines the JSON Schema format for all tools exposed via MCP.
 * These schemas are used by Claude to understand tool capabilities.
 */

import { z } from 'zod';

// =============================================================================
// Zod Schemas for Input Validation
// =============================================================================

/**
 * Query tool input schema
 */
export const QueryInputSchema = z.object({
    sql: z.string().describe('SQL query to execute against the road events database'),
    params: z.array(z.union([z.string(), z.number(), z.null()]))
        .optional()
        .describe('Query parameters for parameterized queries'),
    limit: z.number()
        .min(1)
        .max(1000)
        .optional()
        .default(100)
        .describe('Maximum rows to return'),
    includeCount: z.boolean()
        .optional()
        .default(false)
        .describe('Include total matching row count'),
});

/**
 * Render tool input schema
 */
export const RenderInputSchema = z.object({
    type: z.enum(['chart', 'map', 'table', 'timeline', 'kpi'])
        .describe('Type of visualization to render'),
    data: z.array(z.record(z.unknown()))
        .describe('Data to render'),
    options: z.object({
        title: z.string().optional().describe('Title for the visualization'),
        description: z.string().optional().describe('Description text'),
        chartType: z.enum(['bar', 'line', 'pie', 'doughnut', 'scatter'])
            .optional()
            .describe('Chart type (for chart visualizations)'),
        xField: z.string().optional().describe('X-axis field name'),
        yField: z.string().optional().describe('Y-axis field name'),
        latField: z.string().optional().describe('Latitude field (for maps)'),
        lngField: z.string().optional().describe('Longitude field (for maps)'),
        theme: z.enum(['light', 'dark']).optional().describe('Color theme'),
        standalone: z.boolean().optional().describe('Generate standalone HTML'),
    }).optional().describe('Visualization options'),
});

/**
 * Drilldown tool input schema
 */
export const DrilldownInputSchema = z.object({
    entityType: z.enum(['road', 'state', 'county', 'event', 'region'])
        .describe('Type of entity to drill into'),
    entityId: z.string()
        .describe('Entity identifier'),
    depth: z.number()
        .min(1)
        .max(5)
        .optional()
        .default(1)
        .describe('How deep to drill'),
    eventType: z.enum(['closure', 'roadwork', 'incident'])
        .optional()
        .describe('Filter by event type'),
    limit: z.number()
        .min(1)
        .max(100)
        .optional()
        .default(20)
        .describe('Maximum results per level'),
});

/**
 * Export tool input schema
 */
export const ExportInputSchema = z.object({
    format: z.enum(['html', 'json', 'csv'])
        .describe('Export format'),
    path: z.string()
        .describe('Output file path'),
    data: z.union([
        z.array(z.record(z.unknown())),
        z.record(z.unknown()),
    ]).optional().describe('Data to export'),
    html: z.string()
        .optional()
        .describe('HTML content to export'),
    title: z.string()
        .optional()
        .describe('Title for the export'),
    createDirs: z.boolean()
        .optional()
        .default(true)
        .describe('Create parent directories if needed'),
});

// =============================================================================
// Type Exports
// =============================================================================

export type QueryInput = z.infer<typeof QueryInputSchema>;
export type RenderInput = z.infer<typeof RenderInputSchema>;
export type DrilldownInput = z.infer<typeof DrilldownInputSchema>;
export type ExportInput = z.infer<typeof ExportInputSchema>;

// =============================================================================
// MCP Tool Definitions
// =============================================================================

export interface McpToolDefinition {
    name: string;
    description: string;
    inputSchema: {
        type: 'object';
        properties: Record<string, unknown>;
        required?: string[];
    };
}

/**
 * Convert Zod schema to JSON Schema format for MCP
 */
function zodToJsonSchema(schema: z.ZodObject<z.ZodRawShape>): {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
} {
    const shape = schema._def.shape();
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
        const zodValue = value as z.ZodTypeAny;
        properties[key] = zodFieldToJsonSchema(zodValue);

        // Check if field is required
        if (!zodValue.isOptional()) {
            required.push(key);
        }
    }

    return {
        type: 'object',
        properties,
        ...(required.length > 0 ? { required } : {}),
    };
}

/**
 * Convert a Zod field to JSON Schema
 */
function zodFieldToJsonSchema(field: z.ZodTypeAny): Record<string, unknown> {
    const schema: Record<string, unknown> = {};

    // Get description
    if (field._def.description) {
        schema.description = field._def.description;
    }

    // Handle optionals
    if (field instanceof z.ZodOptional) {
        return zodFieldToJsonSchema(field._def.innerType);
    }

    // Handle defaults
    if (field instanceof z.ZodDefault) {
        const inner = zodFieldToJsonSchema(field._def.innerType);
        return { ...inner, default: field._def.defaultValue() };
    }

    // Handle types
    if (field instanceof z.ZodString) {
        schema.type = 'string';
    } else if (field instanceof z.ZodNumber) {
        schema.type = 'number';
        if (field._def.checks) {
            for (const check of field._def.checks) {
                if (check.kind === 'min') schema.minimum = check.value;
                if (check.kind === 'max') schema.maximum = check.value;
            }
        }
    } else if (field instanceof z.ZodBoolean) {
        schema.type = 'boolean';
    } else if (field instanceof z.ZodEnum) {
        schema.type = 'string';
        schema.enum = field._def.values;
    } else if (field instanceof z.ZodArray) {
        schema.type = 'array';
        schema.items = zodFieldToJsonSchema(field._def.type);
    } else if (field instanceof z.ZodObject) {
        return zodToJsonSchema(field);
    } else if (field instanceof z.ZodUnion) {
        schema.oneOf = field._def.options.map(zodFieldToJsonSchema);
    } else if (field instanceof z.ZodRecord) {
        schema.type = 'object';
        schema.additionalProperties = true;
    } else if (field instanceof z.ZodNull) {
        schema.type = 'null';
    }

    return schema;
}

// =============================================================================
// Tool Definitions
// =============================================================================

/**
 * Query tool definition
 */
export const QUERY_TOOL: McpToolDefinition = {
    name: 'query',
    description: `Execute a SQL query against the road events database.
Use this tool to retrieve road closures, roadworks, and incidents data.
Always use LIMIT clauses and parameterized queries for safety.
The database contains: road_events table with columns: id, road_name, state, county, event_type, severity, start_time, end_time, lat, lng, description.`,
    inputSchema: zodToJsonSchema(QueryInputSchema),
};

/**
 * Render tool definition
 */
export const RENDER_TOOL: McpToolDefinition = {
    name: 'render',
    description: `Render query results as visualizations.
Supports charts (bar, line, pie), maps, tables, timelines, and KPIs.
Returns HTML that can be displayed to the user.
Use appropriate visualization types: charts for comparisons, maps for geographic data, timelines for temporal data.`,
    inputSchema: zodToJsonSchema(RenderInputSchema),
};

/**
 * Drilldown tool definition
 */
export const DRILLDOWN_TOOL: McpToolDefinition = {
    name: 'drilldown',
    description: `Drill down into specific entities for detailed analysis.
Use this to explore hierarchically: region -> state -> county -> road -> event.
Returns summary statistics, child entities, and suggestions for further exploration.`,
    inputSchema: zodToJsonSchema(DrilldownInputSchema),
};

/**
 * Export tool definition
 */
export const EXPORT_TOOL: McpToolDefinition = {
    name: 'export',
    description: `Export visualizations and data to files.
Supports HTML (for reports), JSON (for data), and CSV (for spreadsheets).
Use this when the user wants to save or share results.`,
    inputSchema: zodToJsonSchema(ExportInputSchema),
};

/**
 * All tool definitions
 */
export const TOOL_DEFINITIONS: McpToolDefinition[] = [
    QUERY_TOOL,
    RENDER_TOOL,
    DRILLDOWN_TOOL,
    EXPORT_TOOL,
];

/**
 * Tool name constants
 */
export const ToolNames = {
    QUERY: 'query',
    RENDER: 'render',
    DRILLDOWN: 'drilldown',
    EXPORT: 'export',
} as const;

export type ToolName = typeof ToolNames[keyof typeof ToolNames];
