#!/usr/bin/env node

/**
 * MCP Server for Road Intelligence Platform
 *
 * Exposes road data analysis tools via Model Context Protocol.
 * Run with: npm run mcp
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';

import {
  TOOL_DEFINITIONS,
  ToolNames,
  ExecuteQuerySchema,
  GetSchemaSchema,
  FindHotspotsSchema,
  RankByMetricSchema,
  VisualizeSchema,
  RenderToHtmlSchema,
  GetEventDetailsSchema,
} from './tools.js';

import { clusterByGeohash, rankByMetric, getEventDetails, SCHEMA_INFO } from '../query/templates.js';
import { validateSql, enforceLimit } from '../query/builder.js';

// =============================================================================
// Database Interface (Placeholder)
// =============================================================================

/**
 * Database interface - to be implemented by data-layer
 * For now, returns mock data or throws appropriate errors
 */
interface DatabaseResult {
  rows: Record<string, unknown>[];
  rowCount: number;
  queryTimeMs: number;
}

async function executeQuery(sql: string, params: (string | number | null)[]): Promise<DatabaseResult> {
  // TODO: Integrate with @road-intel/data-layer
  // For now, simulate query execution
  console.error(`[MCP] Executing query: ${sql.substring(0, 100)}...`);
  console.error(`[MCP] Params: ${JSON.stringify(params)}`);

  // Return mock result
  return {
    rows: [],
    rowCount: 0,
    queryTimeMs: 0,
  };
}

// =============================================================================
// Tool Handlers
// =============================================================================

type ToolResult = CallToolResult;

/**
 * Handle executeQuery tool
 */
async function handleExecuteQuery(args: unknown): Promise<ToolResult> {
  const parsed = ExecuteQuerySchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { sql, params = [] } = parsed.data;

  // Validate SQL safety
  const validation = validateSql(sql);
  if (!validation.valid) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: 'Query validation failed',
            issues: validation.issues,
          }),
        },
      ],
      isError: true,
    };
  }

  // Enforce limit
  const safeSql = enforceLimit(sql, 1000);

  try {
    const result = await executeQuery(safeSql, params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            rows: result.rows,
            rowCount: result.rowCount,
            queryTimeMs: result.queryTimeMs,
          }),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new McpError(ErrorCode.InternalError, `Query execution failed: ${message}`);
  }
}

/**
 * Handle getSchema tool
 */
async function handleGetSchema(args: unknown): Promise<ToolResult> {
  const parsed = GetSchemaSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { includeViews, includeIndexes } = parsed.data;

  const schema: Record<string, unknown> = {
    tables: SCHEMA_INFO.tables,
  };

  if (includeViews) {
    schema.views = SCHEMA_INFO.views;
  }

  if (includeIndexes) {
    schema.indexes = SCHEMA_INFO.tables.road_events.indexes;
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(schema, null, 2),
      },
    ],
  };
}

/**
 * Handle findHotspots tool
 */
async function handleFindHotspots(args: unknown): Promise<ToolResult> {
  const parsed = FindHotspotsSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { state, eventType, precision, minCount, limit } = parsed.data;

  const query = clusterByGeohash({
    state,
    eventType,
    precision,
    minCount,
    limit,
  });

  try {
    const result = await executeQuery(query.sql, query.params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            clusters: result.rows,
            count: result.rowCount,
            queryTimeMs: result.queryTimeMs,
            description: `Found ${result.rowCount} geographic clusters`,
          }),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new McpError(ErrorCode.InternalError, `Hotspot query failed: ${message}`);
  }
}

/**
 * Handle rankByMetric tool
 */
async function handleRankByMetric(args: unknown): Promise<ToolResult> {
  const parsed = RankByMetricSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { metric, groupBy, eventType, state, limit, order } = parsed.data;

  const query = rankByMetric({
    metric,
    groupBy,
    eventType,
    state,
    limit,
    order,
  });

  try {
    const result = await executeQuery(query.sql, query.params);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            rankings: result.rows,
            count: result.rowCount,
            queryTimeMs: result.queryTimeMs,
            description: `Top ${limit} ${groupBy}s by ${metric}`,
          }),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new McpError(ErrorCode.InternalError, `Ranking query failed: ${message}`);
  }
}

/**
 * Handle visualize tool
 */
async function handleVisualize(args: unknown): Promise<ToolResult> {
  const parsed = VisualizeSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { data, type, options } = parsed.data;

  // TODO: Integrate with @road-intel/query-serializer
  // For now, return a mock RenderSpec
  const renderSpec = {
    type,
    meta: {
      title: options?.title ?? 'Road Intelligence Visualization',
      description: options?.description,
      generatedAt: new Date().toISOString(),
      queryTimeMs: 0,
      totalRecords: data.length,
    },
    data: buildMockVisualizationData(data, type, options),
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(renderSpec),
      },
    ],
  };
}

/**
 * Build mock visualization data based on type
 */
function buildMockVisualizationData(
  data: Record<string, unknown>[],
  type: string,
  options?: { chartType?: string; xField?: string; yField?: string; latField?: string; lngField?: string }
): unknown {
  switch (type) {
    case 'chart': {
      const xField = options?.xField ?? Object.keys(data[0] ?? {})[0] ?? 'label';
      const yField = options?.yField ?? Object.keys(data[0] ?? {})[1] ?? 'value';

      return {
        chartType: options?.chartType ?? 'bar',
        labels: data.map((row) => String(row[xField] ?? '')),
        datasets: [
          {
            label: yField,
            data: data.map((row) => Number(row[yField] ?? 0)),
            backgroundColor: '#3b82f6',
          },
        ],
      };
    }

    case 'map': {
      const latField = options?.latField ?? 'center_lat';
      const lngField = options?.lngField ?? 'center_lng';

      // Calculate center and bounds
      const lats = data.map((row) => Number(row[latField])).filter((n) => !isNaN(n));
      const lngs = data.map((row) => Number(row[lngField])).filter((n) => !isNaN(n));

      const centerLat = lats.length > 0 ? lats.reduce((a, b) => a + b, 0) / lats.length : 39.8283;
      const centerLng = lngs.length > 0 ? lngs.reduce((a, b) => a + b, 0) / lngs.length : -98.5795;

      return {
        center: [centerLat, centerLng],
        zoom: 5,
        layers: [
          {
            type: 'cluster',
            data: {
              type: 'FeatureCollection',
              features: data.map((row, i) => ({
                type: 'Feature',
                geometry: {
                  type: 'Point',
                  coordinates: [Number(row[lngField]) || 0, Number(row[latField]) || 0],
                },
                properties: {
                  id: i,
                  ...row,
                },
              })),
            },
          },
        ],
      };
    }

    case 'kpi': {
      const value = data[0] ?? {};
      const firstKey = Object.keys(value)[0] ?? 'value';
      return {
        value: value[firstKey] ?? 0,
        label: firstKey.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      };
    }

    case 'table': {
      const columns = Object.keys(data[0] ?? {}).map((key) => ({
        key,
        label: key.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
        type: 'string' as const,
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

    case 'timeline': {
      return {
        timeRange: {
          start: new Date().toISOString(),
          end: new Date().toISOString(),
        },
        events: data.map((row, i) => ({
          id: String(row['id'] ?? i),
          start: String(row['start_time'] ?? new Date().toISOString()),
          end: row['end_time'] ? String(row['end_time']) : undefined,
          label: String(row['road_name'] ?? row['description'] ?? `Event ${i}`),
        })),
      };
    }

    default:
      return data;
  }
}

/**
 * Handle renderToHtml tool
 */
async function handleRenderToHtml(args: unknown): Promise<ToolResult> {
  const parsed = RenderToHtmlSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { spec, options } = parsed.data;

  // TODO: Integrate with @road-intel/ui-components
  // For now, return a simple HTML representation
  const standalone = options?.standalone ?? false;
  const theme = options?.theme ?? 'light';

  const content = `
<div class="ri-visualization ri-theme-${theme}">
  <div class="ri-meta">
    <h3>${(spec as Record<string, unknown>).type ?? 'Visualization'}</h3>
  </div>
  <div class="ri-content">
    <pre>${JSON.stringify(spec, null, 2)}</pre>
  </div>
</div>
`.trim();

  const html = standalone
    ? `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Road Intelligence Visualization</title>
  <style>
    .ri-visualization { font-family: system-ui, sans-serif; padding: 1rem; }
    .ri-theme-dark { background: #1f2937; color: #f3f4f6; }
    .ri-theme-light { background: #ffffff; color: #111827; }
    .ri-meta h3 { margin: 0 0 1rem; }
    .ri-content pre { overflow: auto; padding: 1rem; background: #f3f4f6; border-radius: 4px; }
    .ri-theme-dark .ri-content pre { background: #374151; }
  </style>
</head>
<body>
  ${content}
</body>
</html>`
    : content;

  return {
    content: [
      {
        type: 'text',
        text: html,
      },
    ],
  };
}

/**
 * Handle getEventDetails tool
 */
async function handleGetEventDetails(args: unknown): Promise<ToolResult> {
  const parsed = GetEventDetailsSchema.safeParse(args);
  if (!parsed.success) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
  }

  const { id } = parsed.data;
  const query = getEventDetails({ id });

  try {
    const result = await executeQuery(query.sql, query.params);

    if (result.rowCount === 0) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              error: 'Event not found',
              id,
            }),
          },
        ],
        isError: true,
      };
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            event: result.rows[0],
            queryTimeMs: result.queryTimeMs,
          }),
        },
      ],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    throw new McpError(ErrorCode.InternalError, `Event details query failed: ${message}`);
  }
}

// =============================================================================
// MCP Server Setup
// =============================================================================

async function main(): Promise<void> {
  const server = new Server(
    {
      name: 'road-intelligence-mcp',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Handle list tools request
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: TOOL_DEFINITIONS,
    };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    switch (name) {
      case ToolNames.EXECUTE_QUERY:
        return handleExecuteQuery(args);

      case ToolNames.GET_SCHEMA:
        return handleGetSchema(args);

      case ToolNames.FIND_HOTSPOTS:
        return handleFindHotspots(args);

      case ToolNames.RANK_BY_METRIC:
        return handleRankByMetric(args);

      case ToolNames.VISUALIZE:
        return handleVisualize(args);

      case ToolNames.RENDER_TO_HTML:
        return handleRenderToHtml(args);

      case ToolNames.GET_EVENT_DETAILS:
        return handleGetEventDetails(args);

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  });

  // Connect via stdio
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('[MCP] Road Intelligence MCP server started');
}

// Run server
main().catch((error) => {
  console.error('[MCP] Fatal error:', error);
  process.exit(1);
});
