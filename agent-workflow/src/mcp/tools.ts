/**
 * MCP Tool Definitions for Road Intelligence Platform
 *
 * These tools are exposed via Model Context Protocol for agentic workflows.
 */

import { z } from 'zod';

// =============================================================================
// Input Schemas (Zod for validation)
// =============================================================================

export const ExecuteQuerySchema = z.object({
  sql: z.string().describe('SQL query to execute against the road events database'),
  params: z.array(z.union([z.string(), z.number(), z.null()])).optional().describe('Query parameters for safe parameterized queries'),
});

export const GetSchemaSchema = z.object({
  includeViews: z.boolean().optional().default(true).describe('Include view definitions in the schema'),
  includeIndexes: z.boolean().optional().default(false).describe('Include index definitions'),
});

export const FindHotspotsSchema = z.object({
  state: z.string().optional().describe('Filter by US state code (e.g., "NJ", "CA")'),
  eventType: z.enum(['closure', 'roadwork', 'incident']).optional().describe('Filter by event type'),
  precision: z.number().min(1).max(8).optional().default(4).describe('Geohash precision (1-8). Higher = more granular. 4 = ~40km cells'),
  minCount: z.number().optional().default(1).describe('Minimum event count to include a cluster'),
  limit: z.number().optional().default(100).describe('Maximum number of clusters to return'),
});

export const RankByMetricSchema = z.object({
  metric: z.enum(['count', 'severity', 'duration', 'lanes_affected']).describe('Metric to rank by'),
  groupBy: z.enum(['road', 'county', 'state', 'road_class']).describe('Field to group results by'),
  eventType: z.enum(['closure', 'roadwork', 'incident']).optional().describe('Filter by event type'),
  state: z.string().optional().describe('Filter by US state code'),
  limit: z.number().min(1).max(100).optional().default(10).describe('Number of results to return'),
  order: z.enum(['asc', 'desc']).optional().default('desc').describe('Sort order'),
});

export const VisualizeSchema = z.object({
  data: z.array(z.record(z.unknown())).describe('Query result data to visualize'),
  type: z.enum(['chart', 'map', 'timeline', 'kpi', 'table']).describe('Visualization type'),
  options: z
    .object({
      chartType: z.enum(['bar', 'line', 'pie', 'doughnut', 'scatter']).optional(),
      xField: z.string().optional().describe('Field for x-axis'),
      yField: z.string().optional().describe('Field for y-axis'),
      latField: z.string().optional().describe('Field for latitude'),
      lngField: z.string().optional().describe('Field for longitude'),
      title: z.string().optional(),
      description: z.string().optional(),
    })
    .optional()
    .describe('Visualization-specific options'),
});

export const RenderToHtmlSchema = z.object({
  spec: z.record(z.unknown()).describe('RenderSpec object to convert to HTML'),
  options: z
    .object({
      includeStyles: z.boolean().optional().default(true),
      includeScripts: z.boolean().optional().default(true),
      standalone: z.boolean().optional().default(false).describe('Generate full HTML document'),
      theme: z.enum(['light', 'dark']).optional().default('light'),
    })
    .optional(),
});

export const GetEventDetailsSchema = z.object({
  id: z.string().describe('Event ID to retrieve'),
});

// =============================================================================
// Type Exports
// =============================================================================

export type ExecuteQueryInput = z.infer<typeof ExecuteQuerySchema>;
export type GetSchemaInput = z.infer<typeof GetSchemaSchema>;
export type FindHotspotsInput = z.infer<typeof FindHotspotsSchema>;
export type RankByMetricInput = z.infer<typeof RankByMetricSchema>;
export type VisualizeInput = z.infer<typeof VisualizeSchema>;
export type RenderToHtmlInput = z.infer<typeof RenderToHtmlSchema>;
export type GetEventDetailsInput = z.infer<typeof GetEventDetailsSchema>;

// =============================================================================
// Tool Definitions (MCP Format)
// =============================================================================

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'executeQuery',
    description:
      'Execute a SQL query against the road events database. Use parameterized queries for safety. Results are limited to prevent overloading.',
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'SQL query to execute. Must include LIMIT clause for safety.',
        },
        params: {
          type: 'array',
          items: { oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'null' }] },
          description: 'Query parameters for safe parameterized queries',
        },
      },
      required: ['sql'],
    },
  },
  {
    name: 'getSchema',
    description:
      'Get the database schema for the road events database. Returns table definitions, columns, types, and optionally views and indexes.',
    inputSchema: {
      type: 'object',
      properties: {
        includeViews: {
          type: 'boolean',
          description: 'Include view definitions',
          default: true,
        },
        includeIndexes: {
          type: 'boolean',
          description: 'Include index definitions',
          default: false,
        },
      },
    },
  },
  {
    name: 'findHotspots',
    description:
      'Find geographic hotspots for road events by clustering using geohash. Returns aggregated counts per geographic region.',
    inputSchema: {
      type: 'object',
      properties: {
        state: {
          type: 'string',
          description: 'Filter by US state code (e.g., "NJ", "CA")',
        },
        eventType: {
          type: 'string',
          enum: ['closure', 'roadwork', 'incident'],
          description: 'Filter by event type',
        },
        precision: {
          type: 'number',
          description: 'Geohash precision (1-8). Higher = more granular. 4 = ~40km cells',
          default: 4,
          minimum: 1,
          maximum: 8,
        },
        minCount: {
          type: 'number',
          description: 'Minimum event count to include a cluster',
          default: 1,
        },
        limit: {
          type: 'number',
          description: 'Maximum number of clusters to return',
          default: 100,
        },
      },
    },
  },
  {
    name: 'rankByMetric',
    description:
      'Rank roads, counties, or states by a metric (count, severity, duration, lanes affected). Returns top N results with IDs for drill-down.',
    inputSchema: {
      type: 'object',
      properties: {
        metric: {
          type: 'string',
          enum: ['count', 'severity', 'duration', 'lanes_affected'],
          description: 'Metric to rank by',
        },
        groupBy: {
          type: 'string',
          enum: ['road', 'county', 'state', 'road_class'],
          description: 'Field to group results by',
        },
        eventType: {
          type: 'string',
          enum: ['closure', 'roadwork', 'incident'],
          description: 'Filter by event type',
        },
        state: {
          type: 'string',
          description: 'Filter by US state code',
        },
        limit: {
          type: 'number',
          description: 'Number of results to return (1-100)',
          default: 10,
          minimum: 1,
          maximum: 100,
        },
        order: {
          type: 'string',
          enum: ['asc', 'desc'],
          description: 'Sort order',
          default: 'desc',
        },
      },
      required: ['metric', 'groupBy'],
    },
  },
  {
    name: 'visualize',
    description:
      'Create a visualization specification (RenderSpec) from query result data. Supports charts, maps, timelines, KPIs, and tables.',
    inputSchema: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: { type: 'object' },
          description: 'Query result data to visualize',
        },
        type: {
          type: 'string',
          enum: ['chart', 'map', 'timeline', 'kpi', 'table'],
          description: 'Visualization type',
        },
        options: {
          type: 'object',
          description: 'Visualization-specific options',
          properties: {
            chartType: {
              type: 'string',
              enum: ['bar', 'line', 'pie', 'doughnut', 'scatter'],
            },
            xField: { type: 'string', description: 'Field for x-axis' },
            yField: { type: 'string', description: 'Field for y-axis' },
            latField: { type: 'string', description: 'Field for latitude' },
            lngField: { type: 'string', description: 'Field for longitude' },
            title: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
      required: ['data', 'type'],
    },
  },
  {
    name: 'renderToHtml',
    description:
      'Render a visualization specification (RenderSpec) to HTML. Can produce standalone HTML documents or embeddable fragments.',
    inputSchema: {
      type: 'object',
      properties: {
        spec: {
          type: 'object',
          description: 'RenderSpec object to convert to HTML',
        },
        options: {
          type: 'object',
          properties: {
            includeStyles: {
              type: 'boolean',
              description: 'Include inline CSS',
              default: true,
            },
            includeScripts: {
              type: 'boolean',
              description: 'Include inline JavaScript',
              default: true,
            },
            standalone: {
              type: 'boolean',
              description: 'Generate full HTML document',
              default: false,
            },
            theme: {
              type: 'string',
              enum: ['light', 'dark'],
              default: 'light',
            },
          },
        },
      },
      required: ['spec'],
    },
  },
  {
    name: 'getEventDetails',
    description: 'Get full details for a specific road event by ID. Returns all fields including raw data.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: 'Event ID to retrieve',
        },
      },
      required: ['id'],
    },
  },
];

// =============================================================================
// Tool Name Constants
// =============================================================================

export const ToolNames = {
  EXECUTE_QUERY: 'executeQuery',
  GET_SCHEMA: 'getSchema',
  FIND_HOTSPOTS: 'findHotspots',
  RANK_BY_METRIC: 'rankByMetric',
  VISUALIZE: 'visualize',
  RENDER_TO_HTML: 'renderToHtml',
  GET_EVENT_DETAILS: 'getEventDetails',
} as const;

export type ToolName = (typeof ToolNames)[keyof typeof ToolNames];
