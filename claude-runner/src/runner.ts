/**
 * Claude Runner - Main Subprocess Manager
 *
 * Manages a Claude Code subprocess with memory management, MCP tools,
 * and conversation persistence for the Road Intelligence Platform.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MemoryManager, createMemoryManager } from './memory/manager.js';
import { ToolRegistry, createToolRegistry, type ToolName } from './tools/index.js';
import type {
    Memory,
    MemoryConfig,
    Artifact,
    MessageMetadata,
    CompactionOptions,
    CompactionResult,
} from './memory/types.js';

// =============================================================================
// Types
// =============================================================================

/**
 * Configuration options for ClaudeRunner
 */
export interface ClaudeRunnerConfig {
    /** Memory management configuration */
    memory?: Partial<MemoryConfig>;
    /** Tools to enable */
    tools?: ToolName[];
    /** Working directory */
    cwd?: string;
    /** Path to claude binary */
    claudePath?: string;
    /** Database path for queries */
    dbPath?: string;
    /** Allow file writes (export tool) */
    allowFileWrites?: boolean;
    /** Custom system prompt file */
    systemPromptPath?: string;
    /** Dry run mode (no actual Claude calls) */
    dryRun?: boolean;
}

/**
 * Response from sending a message to Claude
 */
export interface ClaudeResponse {
    /** Text response from Claude */
    text: string;
    /** Rendered HTML (if any visualizations) */
    html: string | null;
    /** Artifacts generated */
    artifacts: Artifact[];
    /** Whether response was truncated */
    truncated: boolean;
    /** Duration of the request */
    durationMs: number;
}

/**
 * Events emitted by ClaudeRunner
 */
export interface ClaudeRunnerEvents {
    'start': [];
    'stop': [];
    'message': [{ role: 'user' | 'assistant'; content: string }];
    'tool': [{ name: string; input: unknown; output: unknown }];
    'error': [Error];
    'compact': [CompactionResult];
}

// =============================================================================
// ClaudeRunner Class
// =============================================================================

/**
 * Manages Claude Code subprocess with memory and tools
 */
export class ClaudeRunner extends EventEmitter {
    private config: Required<ClaudeRunnerConfig>;
    private memory: MemoryManager;
    private tools: ToolRegistry;
    private process: ChildProcess | null = null;
    private systemPrompt: string | null = null;
    private running: boolean = false;

    constructor(config: ClaudeRunnerConfig = {}) {
        super();

        // Apply defaults
        this.config = {
            memory: config.memory ?? {},
            tools: config.tools ?? ['query', 'render', 'drilldown', 'export'],
            cwd: config.cwd ?? process.cwd(),
            claudePath: config.claudePath ?? process.env.CLAUDE_CODE_PATH ?? 'claude',
            dbPath: config.dbPath ?? process.env.ROAD_INTEL_DB ?? ':memory:',
            allowFileWrites: config.allowFileWrites ?? false,
            systemPromptPath: config.systemPromptPath ?? '',
            dryRun: config.dryRun ?? false,
        };

        // Initialize memory manager
        this.memory = createMemoryManager(this.config.memory);

        // Initialize tool registry
        this.tools = createToolRegistry(this.config.tools, {
            cwd: this.config.cwd,
            dbPath: this.config.dbPath,
            allowFileWrites: this.config.allowFileWrites,
            sessionId: this.memory.getSessionId(),
            onProgress: (msg) => this.emit('progress', msg),
        });
    }

    // =========================================================================
    // Lifecycle Methods
    // =========================================================================

    /**
     * Start the Claude runner
     */
    async start(): Promise<void> {
        if (this.running) {
            return;
        }

        // Load system prompt
        await this.loadSystemPrompt();

        // In dry run mode, don't spawn actual process
        if (!this.config.dryRun) {
            this.spawnProcess();
        }

        this.running = true;
        this.emit('start');
    }

    /**
     * Stop the Claude runner
     */
    async stop(): Promise<void> {
        if (!this.running) {
            return;
        }

        if (this.process) {
            this.process.kill();
            this.process = null;
        }

        this.running = false;
        this.emit('stop');
    }

    /**
     * Check if runner is active
     */
    isRunning(): boolean {
        return this.running;
    }

    // =========================================================================
    // Communication Methods
    // =========================================================================

    /**
     * Send a message to Claude and get a response
     */
    async send(content: string): Promise<ClaudeResponse> {
        const startTime = Date.now();

        if (!this.running) {
            throw new Error('Runner not started. Call start() first.');
        }

        // Add user message to memory
        this.memory.addUserMessage(content);
        this.emit('message', { role: 'user', content });

        try {
            // Get response (either from subprocess or dry run)
            let response: ClaudeResponse;

            if (this.config.dryRun) {
                response = await this.dryRunResponse(content);
            } else {
                response = await this.processMessage(content);
            }

            // Add assistant message to memory
            const metadata: MessageMetadata = {
                artifacts: response.artifacts,
            };
            this.memory.addAssistantMessage(response.text, metadata);
            this.emit('message', { role: 'assistant', content: response.text });

            return {
                ...response,
                durationMs: Date.now() - startTime,
            };
        } catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            this.emit('error', err);
            throw err;
        }
    }

    /**
     * Process a message through Claude subprocess
     */
    private async processMessage(content: string): Promise<ClaudeResponse> {
        // This is a simplified implementation
        // In practice, you would communicate with the Claude subprocess
        // via stdin/stdout with proper message formatting

        // For now, we use the Anthropic SDK directly
        const Anthropic = await import('@anthropic-ai/sdk').then(m => m.default);
        const client = new Anthropic();

        // Build messages for API
        const messages = this.memory.getMessagesForApi();

        // Add system prompt
        const systemPrompt = this.systemPrompt ?? this.getDefaultSystemPrompt();

        const response = await client.messages.create({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 4096,
            system: systemPrompt,
            messages,
        });

        // Extract text content
        const textBlocks = response.content.filter(b => b.type === 'text');
        const text = textBlocks.map(b => b.type === 'text' ? b.text : '').join('\n');

        // Extract any tool use (would need tool execution here)
        const artifacts: Artifact[] = [];
        let html: string | null = null;

        // Check for tool use in response
        for (const block of response.content) {
            if (block.type === 'tool_use') {
                const toolName = block.name as ToolName;
                const toolInput = block.input as Record<string, unknown>;

                // Execute tool
                const result = await this.tools.executeAndRecord(toolName, toolInput);
                this.emit('tool', { name: toolName, input: toolInput, output: result.result.data });

                // Collect artifacts
                if (result.result.artifacts) {
                    artifacts.push(...result.result.artifacts);
                }

                // Check for HTML output
                if (toolName === 'render' && result.result.data) {
                    const renderData = result.result.data as { html?: string };
                    if (renderData.html) {
                        html = renderData.html;
                    }
                }
            }
        }

        return {
            text,
            html,
            artifacts,
            truncated: response.stop_reason === 'max_tokens',
            durationMs: 0,
        };
    }

    /**
     * Generate a dry run response (for testing)
     */
    private async dryRunResponse(content: string): Promise<ClaudeResponse> {
        // Simulate processing delay
        await new Promise(resolve => setTimeout(resolve, 100));

        return {
            text: `[Dry Run] Received: "${content.slice(0, 50)}..."`,
            html: null,
            artifacts: [],
            truncated: false,
            durationMs: 100,
        };
    }

    // =========================================================================
    // Memory Methods
    // =========================================================================

    /**
     * Get current memory state
     */
    getMemory(): Memory {
        return this.memory.getMemory();
    }

    /**
     * Compact memory manually
     */
    async compact(options?: CompactionOptions): Promise<CompactionResult> {
        const result = await this.memory.compact(options);
        this.emit('compact', result);
        return result;
    }

    /**
     * Reset memory
     */
    resetMemory(): void {
        this.memory.reset();
    }

    /**
     * Start a new session (preserves summary)
     */
    newSession(): void {
        this.memory.newSession();
    }

    /**
     * Export memory as JSON
     */
    exportMemory(): string {
        return this.memory.toJSON();
    }

    /**
     * Import memory from JSON
     */
    importMemory(json: string): void {
        this.memory.fromJSON(json);
    }

    // =========================================================================
    // Tool Methods
    // =========================================================================

    /**
     * Get the tool registry
     */
    getTools(): ToolRegistry {
        return this.tools;
    }

    /**
     * Execute a tool directly
     */
    async executeTool<T>(name: ToolName, input: unknown): Promise<T> {
        const result = await this.tools.execute(name, input as never);
        if (!result.success) {
            throw new Error(result.error);
        }
        return result.data as T;
    }

    // =========================================================================
    // Private Methods
    // =========================================================================

    /**
     * Load the system prompt
     */
    private async loadSystemPrompt(): Promise<void> {
        if (this.config.systemPromptPath) {
            try {
                this.systemPrompt = await readFile(this.config.systemPromptPath, 'utf-8');
                return;
            } catch {
                console.warn(`[ClaudeRunner] Could not load system prompt from ${this.config.systemPromptPath}`);
            }
        }

        // Try default location
        try {
            const __dirname = dirname(fileURLToPath(import.meta.url));
            const defaultPath = join(__dirname, '..', '..', 'prompts', 'system.md');
            this.systemPrompt = await readFile(defaultPath, 'utf-8');
        } catch {
            // Use built-in default
            this.systemPrompt = this.getDefaultSystemPrompt();
        }
    }

    /**
     * Get the default system prompt
     */
    private getDefaultSystemPrompt(): string {
        return `You are a Road Intelligence analyst assistant. Your role is to help users explore and analyze road closures, roadworks, and incidents data.

You have access to these tools:
- query: Execute SQL queries against the road events database
- render: Create visualizations (charts, maps, tables, timelines)
- drilldown: Explore data hierarchically (state -> county -> road -> event)
- export: Save results to files (HTML, JSON, CSV)

Guidelines:
1. Start with broad queries, then drill down based on user interest
2. Always explain what you're doing and what the data shows
3. Suggest relevant visualizations for the data
4. Proactively offer drill-down options when results are interesting
5. Handle errors gracefully and suggest alternatives

Database schema:
- road_events: id, road_name, state, county, event_type, severity, start_time, end_time, lat, lng, description

Remember to be helpful, accurate, and insightful in your analysis.`;
    }

    /**
     * Spawn the Claude subprocess
     */
    private spawnProcess(): void {
        this.process = spawn(this.config.claudePath, [], {
            cwd: this.config.cwd,
            stdio: ['pipe', 'pipe', 'pipe'],
            env: {
                ...process.env,
                ROAD_INTEL_DB: this.config.dbPath,
            },
        });

        this.process.on('error', (error) => {
            this.emit('error', error);
        });

        this.process.on('exit', (code) => {
            if (this.running) {
                console.error(`[ClaudeRunner] Process exited with code ${code}`);
                this.running = false;
                this.emit('stop');
            }
        });
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new ClaudeRunner instance
 */
export function createClaudeRunner(config?: ClaudeRunnerConfig): ClaudeRunner {
    return new ClaudeRunner(config);
}
