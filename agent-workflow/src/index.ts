/**
 * Agent Workflow - Public API
 *
 * Agentic layer for natural language road data queries.
 *
 * @packageDocumentation
 */

// =============================================================================
// MCP Tools
// =============================================================================

export {
  TOOL_DEFINITIONS,
  ToolNames,
  ExecuteQuerySchema,
  GetSchemaSchema,
  FindHotspotsSchema,
  RankByMetricSchema,
  VisualizeSchema,
  RenderToHtmlSchema,
  GetEventDetailsSchema,
  type ExecuteQueryInput,
  type GetSchemaInput,
  type FindHotspotsInput,
  type RankByMetricInput,
  type VisualizeInput,
  type RenderToHtmlInput,
  type GetEventDetailsInput,
  type ToolDefinition,
  type ToolName,
} from './mcp/tools.js';

// =============================================================================
// Query Templates
// =============================================================================

export {
  rankByRoad,
  clusterByGeohash,
  getEventDetails,
  eventsByRoad,
  trendByTime,
  rankByMetric,
  getSummaryStats,
  findOverlappingEvents,
  SCHEMA_INFO,
  type RankByRoadParams,
  type ClusterByGeohashParams,
  type GetEventDetailsParams,
  type EventsByRoadParams,
  type TrendByTimeParams,
} from './query/templates.js';

// =============================================================================
// Query Builder
// =============================================================================

export {
  QueryBuilder,
  createQueryBuilder,
  buildQuery,
  validateSql,
  enforceLimit,
  buildWhereClause,
  detectIntent,
  type ParsedIntent,
  type BuiltQuery,
  type EventType,
  type RoadClass,
  type Severity,
  type Metric,
  type GroupBy,
  type TimeBucket,
} from './query/builder.js';

// =============================================================================
// Intent Parser
// =============================================================================

export {
  IntentParser,
  createParser,
  parseQuery,
  parseWithContext,
  type ParserResult,
  type ExtractedEntities,
  type TimeReference,
  type NumberEntity,
} from './intent/parser.js';

// =============================================================================
// Drill-Down Engine
// =============================================================================

export {
  DrillDownEngine,
  createDrillDownEngine,
  analyzeDrillDownOptions,
  DRILL_DOWN_LEVELS,
  type DrillDownLevel,
  type DrillDownContext,
  type DrillDownStep,
  type DrillDownResult,
  type DrillDownSuggestion,
  type DrillDownAnalysis,
} from './drilldown/engine.js';

// =============================================================================
// Response Composer
// =============================================================================

export {
  ResponseComposer,
  createResponseComposer,
  composeResponse,
  generateNarrative,
  type ComposedResponse,
  type VisualizationBlock,
  type DrillDownOption,
  type ResponseMetadata,
  type ComposeOptions,
} from './compose/response.js';
