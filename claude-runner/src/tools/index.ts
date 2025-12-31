/**
 * Tool Registry for Claude Runner
 *
 * Central registry for all MCP tools available to the Claude subprocess.
 * Manages tool registration, execution, and result handling.
 */

import type { Entity, Artifact, ToolCall } from '../memory/types.js';
import { queryTool, type QueryToolInput, type QueryToolOutput } from './query.js';
import { renderTool, type RenderToolInput, type RenderToolOutput } from './render.js';
import { drilldownTool, type DrilldownToolInput, type DrilldownToolOutput } from './drilldown.js';
import { exportTool, type ExportToolInput, type ExportToolOutput } from './export.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Tool names available in the registry
 */
export type ToolName = 'query' | 'render' | 'drilldown' | 'export';

/**
 * Tool input types union
 */
export type ToolInput = QueryToolInput | RenderToolInput | DrilldownToolInput | ExportToolInput;

/**
 * Tool output types union
 */
export type ToolOutput = QueryToolOutput | RenderToolOutput | DrilldownToolOutput | ExportToolOutput;

/**
 * Result of a tool execution
 */
export interface ToolResult<T = ToolOutput> {
    success: boolean;
    data?: T;
    error?: string;
    durationMs: number;
    entities?: Entity[];
    artifacts?: Artifact[];
}

/**
 * Tool handler function signature
 */
export type ToolHandler<I = ToolInput, O = ToolOutput> = (
    input: I,
    context: ToolContext
) => Promise<ToolResult<O>>;

/**
 * Context passed to tool handlers
 */
export interface ToolContext {
    /** Database path for queries */
    dbPath?: string;
    /** Working directory for file operations */
    cwd: string;
    /** Whether file writes are allowed */
    allowFileWrites: boolean;
    /** Current session ID */
    sessionId: string;
    /** Callback for progress updates */
    onProgress?: (message: string) => void;
}

/**
 * Tool definition for registration
 */
export interface ToolDefinition<I = unknown, O = unknown> {
    name: ToolName;
    description: string;
    handler: ToolHandler<I, O>;
}

// =============================================================================
// Tool Registry Class
// =============================================================================

/**
 * Registry for managing tools
 */
export class ToolRegistry {
    private tools: Map<ToolName, ToolDefinition> = new Map();
    private enabledTools: Set<ToolName> = new Set();
    private context: ToolContext;

    constructor(context: Partial<ToolContext> = {}) {
        this.context = {
            cwd: context.cwd ?? process.cwd(),
            allowFileWrites: context.allowFileWrites ?? false,
            sessionId: context.sessionId ?? 'default',
            dbPath: context.dbPath,
            onProgress: context.onProgress,
        };

        // Register default tools
        this.registerDefaultTools();
    }

    /**
     * Register a tool
     */
    register<I, O>(definition: ToolDefinition<I, O>): void {
        this.tools.set(definition.name, definition as ToolDefinition);
    }

    /**
     * Enable a tool
     */
    enable(name: ToolName): void {
        if (this.tools.has(name)) {
            this.enabledTools.add(name);
        }
    }

    /**
     * Disable a tool
     */
    disable(name: ToolName): void {
        this.enabledTools.delete(name);
    }

    /**
     * Enable multiple tools
     */
    enableAll(names: ToolName[]): void {
        for (const name of names) {
            this.enable(name);
        }
    }

    /**
     * Check if a tool is enabled
     */
    isEnabled(name: ToolName): boolean {
        return this.enabledTools.has(name);
    }

    /**
     * Get all enabled tool names
     */
    getEnabledTools(): ToolName[] {
        return Array.from(this.enabledTools);
    }

    /**
     * Get tool definition
     */
    getTool(name: ToolName): ToolDefinition | undefined {
        return this.tools.get(name);
    }

    /**
     * Execute a tool
     */
    async execute<I extends ToolInput, O extends ToolOutput>(
        name: ToolName,
        input: I
    ): Promise<ToolResult<O>> {
        const startTime = Date.now();

        // Check if tool exists
        const tool = this.tools.get(name);
        if (!tool) {
            return {
                success: false,
                error: `Tool not found: ${name}`,
                durationMs: Date.now() - startTime,
            };
        }

        // Check if tool is enabled
        if (!this.enabledTools.has(name)) {
            return {
                success: false,
                error: `Tool not enabled: ${name}`,
                durationMs: Date.now() - startTime,
            };
        }

        try {
            const result = await tool.handler(input, this.context);
            return {
                ...result,
                durationMs: Date.now() - startTime,
            } as ToolResult<O>;
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            return {
                success: false,
                error: message,
                durationMs: Date.now() - startTime,
            };
        }
    }

    /**
     * Execute a tool and create a ToolCall record
     */
    async executeAndRecord<I extends ToolInput>(
        name: ToolName,
        input: I
    ): Promise<{ result: ToolResult; call: ToolCall }> {
        const callId = `${name}-${Date.now()}`;
        const result = await this.execute(name, input);

        const call: ToolCall = {
            id: callId,
            name,
            input: input as Record<string, unknown>,
            output: result.data,
            durationMs: result.durationMs,
            error: result.error,
        };

        return { result, call };
    }

    /**
     * Update context
     */
    updateContext(updates: Partial<ToolContext>): void {
        this.context = { ...this.context, ...updates };
    }

    /**
     * Get current context
     */
    getContext(): ToolContext {
        return { ...this.context };
    }

    /**
     * Register default tools
     */
    private registerDefaultTools(): void {
        this.register({
            name: 'query',
            description: 'Execute SQL queries against the road events database',
            handler: queryTool,
        });

        this.register({
            name: 'render',
            description: 'Render data as visualizations (charts, maps, tables)',
            handler: renderTool,
        });

        this.register({
            name: 'drilldown',
            description: 'Drill down into specific entities for detailed analysis',
            handler: drilldownTool,
        });

        this.register({
            name: 'export',
            description: 'Export visualizations and data to files',
            handler: exportTool,
        });
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new ToolRegistry with specified tools enabled
 */
export function createToolRegistry(
    enabledTools: ToolName[] = ['query', 'render', 'drilldown', 'export'],
    context: Partial<ToolContext> = {}
): ToolRegistry {
    const registry = new ToolRegistry(context);
    registry.enableAll(enabledTools);
    return registry;
}

// =============================================================================
// Re-exports
// =============================================================================

export { queryTool, type QueryToolInput, type QueryToolOutput } from './query.js';
export { renderTool, type RenderToolInput, type RenderToolOutput } from './render.js';
export { drilldownTool, type DrilldownToolInput, type DrilldownToolOutput } from './drilldown.js';
export { exportTool, type ExportToolInput, type ExportToolOutput } from './export.js';
