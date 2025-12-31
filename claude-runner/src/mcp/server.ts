#!/usr/bin/env node

/**
 * MCP Server for Claude Runner
 *
 * Exposes road intelligence tools via Model Context Protocol.
 * Can be run as a standalone server or integrated with ClaudeRunner.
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
    QueryInputSchema,
    RenderInputSchema,
    DrilldownInputSchema,
    ExportInputSchema,
} from './schema.js';

import { ToolRegistry, createToolRegistry, type ToolContext } from '../tools/index.js';

// =============================================================================
// Types
// =============================================================================

export interface McpServerOptions {
    /** Database path */
    dbPath?: string;
    /** Working directory */
    cwd?: string;
    /** Allow file writes */
    allowFileWrites?: boolean;
    /** Enabled tools */
    tools?: Array<'query' | 'render' | 'drilldown' | 'export'>;
}

// =============================================================================
// Tool Handlers
// =============================================================================

/**
 * Handle query tool call
 */
async function handleQuery(
    args: unknown,
    registry: ToolRegistry
): Promise<CallToolResult> {
    const parsed = QueryInputSchema.safeParse(args);
    if (!parsed.success) {
        throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
    }

    const result = await registry.execute('query', parsed.data);

    if (!result.success) {
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify({ error: result.error }),
                },
            ],
            isError: true,
        };
    }

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(result.data, null, 2),
            },
        ],
    };
}

/**
 * Handle render tool call
 */
async function handleRender(
    args: unknown,
    registry: ToolRegistry
): Promise<CallToolResult> {
    const parsed = RenderInputSchema.safeParse(args);
    if (!parsed.success) {
        throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
    }

    const result = await registry.execute('render', parsed.data);

    if (!result.success) {
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify({ error: result.error }),
                },
            ],
            isError: true,
        };
    }

    // Return both HTML and spec
    return {
        content: [
            {
                type: 'text',
                text: result.data?.html ?? '',
            },
        ],
    };
}

/**
 * Handle drilldown tool call
 */
async function handleDrilldown(
    args: unknown,
    registry: ToolRegistry
): Promise<CallToolResult> {
    const parsed = DrilldownInputSchema.safeParse(args);
    if (!parsed.success) {
        throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
    }

    const result = await registry.execute('drilldown', parsed.data);

    if (!result.success) {
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify({ error: result.error }),
                },
            ],
            isError: true,
        };
    }

    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(result.data, null, 2),
            },
        ],
    };
}

/**
 * Handle export tool call
 */
async function handleExport(
    args: unknown,
    registry: ToolRegistry
): Promise<CallToolResult> {
    const parsed = ExportInputSchema.safeParse(args);
    if (!parsed.success) {
        throw new McpError(ErrorCode.InvalidParams, `Invalid parameters: ${parsed.error.message}`);
    }

    const result = await registry.execute('export', parsed.data);

    if (!result.success) {
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify({ error: result.error }),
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
                    success: true,
                    path: result.data?.path,
                    format: result.data?.format,
                    size: result.data?.size,
                }),
            },
        ],
    };
}

// =============================================================================
// MCP Server Class
// =============================================================================

/**
 * MCP Server for Road Intelligence tools
 */
export class McpServer {
    private server: Server;
    private registry: ToolRegistry;
    private options: McpServerOptions;

    constructor(options: McpServerOptions = {}) {
        this.options = options;

        // Create tool registry
        this.registry = createToolRegistry(
            options.tools ?? ['query', 'render', 'drilldown', 'export'],
            {
                dbPath: options.dbPath,
                cwd: options.cwd ?? process.cwd(),
                allowFileWrites: options.allowFileWrites ?? false,
                sessionId: `mcp-${Date.now()}`,
            }
        );

        // Create MCP server
        this.server = new Server(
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

        this.setupHandlers();
    }

    /**
     * Set up request handlers
     */
    private setupHandlers(): void {
        // Handle list tools request
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            // Filter to only enabled tools
            const enabledNames = new Set(this.registry.getEnabledTools());
            const tools = TOOL_DEFINITIONS.filter((t) => enabledNames.has(t.name as 'query' | 'render' | 'drilldown' | 'export'));

            return { tools };
        });

        // Handle tool calls
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;

            switch (name) {
                case ToolNames.QUERY:
                    return handleQuery(args, this.registry);

                case ToolNames.RENDER:
                    return handleRender(args, this.registry);

                case ToolNames.DRILLDOWN:
                    return handleDrilldown(args, this.registry);

                case ToolNames.EXPORT:
                    return handleExport(args, this.registry);

                default:
                    throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
            }
        });
    }

    /**
     * Start the server with stdio transport
     */
    async start(): Promise<void> {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error('[MCP] Road Intelligence MCP server started');
    }

    /**
     * Get the underlying tool registry
     */
    getRegistry(): ToolRegistry {
        return this.registry;
    }

    /**
     * Update tool context
     */
    updateContext(updates: Partial<ToolContext>): void {
        this.registry.updateContext(updates);
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new MCP server instance
 */
export function createMcpServer(options: McpServerOptions = {}): McpServer {
    return new McpServer(options);
}

// =============================================================================
// CLI Entry Point
// =============================================================================

/**
 * Run the MCP server from command line
 */
async function main(): Promise<void> {
    // Parse command line arguments
    const args = process.argv.slice(2);
    const options: McpServerOptions = {
        cwd: process.cwd(),
        allowFileWrites: false,
    };

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        switch (arg) {
            case '--db':
                options.dbPath = args[++i];
                break;
            case '--cwd':
                options.cwd = args[++i];
                break;
            case '--allow-writes':
                options.allowFileWrites = true;
                break;
            case '--tools':
                options.tools = args[++i]?.split(',') as McpServerOptions['tools'];
                break;
            case '--help':
                console.error(`
Road Intelligence MCP Server

Usage: npx @road-intel/claude-runner/mcp [options]

Options:
  --db <path>       Path to SQLite database
  --cwd <path>      Working directory for file operations
  --allow-writes    Allow file write operations
  --tools <list>    Comma-separated list of tools to enable
  --help            Show this help message

Example:
  npx @road-intel/claude-runner/mcp --db ./data/roads.sqlite --allow-writes
`);
                process.exit(0);
        }
    }

    // Check for required environment variables
    if (!process.env.ANTHROPIC_API_KEY) {
        console.error('[MCP] Warning: ANTHROPIC_API_KEY not set (needed for some features)');
    }

    // Create and start server
    const server = createMcpServer(options);
    await server.start();
}

// Run if executed directly
const isMain = import.meta.url.endsWith(process.argv[1]?.replace(/^file:\/\//, '') ?? '');
if (isMain) {
    main().catch((error) => {
        console.error('[MCP] Fatal error:', error);
        process.exit(1);
    });
}
