/**
 * Claude Runner - Public API
 *
 * Manages Claude Code subprocess with memory management, compaction,
 * and custom MCP tools for the Road Intelligence Platform.
 *
 * @packageDocumentation
 *
 * @example
 * ```typescript
 * import { ClaudeRunner, MemoryManager } from '@road-intel/claude-runner';
 *
 * // Create runner with memory management
 * const runner = new ClaudeRunner({
 *     memory: {
 *         maxMessages: 50,
 *         compactionThreshold: 30,
 *         summaryModel: 'haiku'
 *     },
 *     tools: ['query', 'render', 'drilldown', 'export'],
 *     cwd: '/path/to/project'
 * });
 *
 * // Start conversation
 * await runner.start();
 *
 * // Send message and get response
 * const response = await runner.send('Show me roadworks in New Jersey');
 *
 * // Response includes rendered HTML
 * console.log(response.html);      // <div class="ri-chart">...</div>
 * console.log(response.text);      // "I found 47 roadworks..."
 * console.log(response.artifacts); // [{ type: 'chart', data: {...} }]
 *
 * // Get memory state
 * const memory = runner.getMemory();
 * console.log(memory.summary);     // Compacted summary of old messages
 * console.log(memory.messages);    // Recent message window
 *
 * // Stop runner
 * await runner.stop();
 * ```
 */

// =============================================================================
// Core Runner
// =============================================================================

export {
    ClaudeRunner,
    createClaudeRunner,
    type ClaudeRunnerConfig,
    type ClaudeResponse,
    type ClaudeRunnerEvents,
} from './runner.js';

// =============================================================================
// Memory Management
// =============================================================================

export {
    MemoryManager,
    createMemoryManager,
} from './memory/manager.js';

export {
    Compactor,
    createCompactor,
} from './memory/compactor.js';

export type {
    // Message types
    Message,
    MessageRole,
    MessageMetadata,
    ToolCall,
    Artifact,
    Entity,
    ArtifactReference,

    // Memory types
    Memory,
    ConversationState,
    FilterState,
    QueryState,
    Suggestion,

    // Compaction types
    CompactionOptions,
    CompactionResult,

    // Configuration
    MemoryConfig,

    // Serialization
    SerializedMemory,
    SerializedMessage,
} from './memory/types.js';

export {
    DEFAULT_MEMORY_CONFIG,
    serializeMemory,
    deserializeMemory,
} from './memory/types.js';

// =============================================================================
// Tools
// =============================================================================

export {
    ToolRegistry,
    createToolRegistry,
    type ToolName,
    type ToolInput,
    type ToolOutput,
    type ToolResult,
    type ToolHandler,
    type ToolContext,
    type ToolDefinition,
} from './tools/index.js';

export {
    queryTool,
    buildSimpleQuery,
    buildAggregationQuery,
    type QueryToolInput,
    type QueryToolOutput,
} from './tools/query.js';

export {
    renderTool,
    type RenderToolInput,
    type RenderToolOutput,
    type VisualizationType,
    type ChartType,
    type RenderOptions,
    type RenderSpec,
    type RenderMeta,
} from './tools/render.js';

export {
    drilldownTool,
    type DrilldownToolInput,
    type DrilldownToolOutput,
    type DrilldownEntityType,
    type DrilldownEntity,
    type DrilldownSummary,
    type DrilldownChild,
    type DrilldownSuggestion,
} from './tools/drilldown.js';

export {
    exportTool,
    type ExportToolInput,
    type ExportToolOutput,
    type ExportFormat,
} from './tools/export.js';

// =============================================================================
// MCP Server
// =============================================================================

export {
    McpServer,
    createMcpServer,
    type McpServerOptions,
} from './mcp/server.js';

export {
    TOOL_DEFINITIONS,
    ToolNames,
    QueryInputSchema,
    RenderInputSchema,
    DrilldownInputSchema,
    ExportInputSchema,
    type McpToolDefinition,
    type QueryInput,
    type RenderInput,
    type DrilldownInput,
    type ExportInput,
} from './mcp/schema.js';
