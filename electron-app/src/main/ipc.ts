/**
 * Road Intelligence Platform - IPC Handlers
 * Inter-process communication between main and renderer processes
 */

import { ipcMain, BrowserWindow } from 'electron';
import type { ConversationStorage, Conversation, Message } from './storage.js';
import type { StaticExporter } from './exporter.js';

// =============================================================================
// Types
// =============================================================================

interface ClaudeSendPayload {
    content: string;
    conversationId?: string;
}

interface ConversationLoadPayload {
    id: string;
}

interface ExportStaticPayload {
    chatId?: string;
}

interface ClaudeResponse {
    text: string;
    html?: string;
    artifacts?: Array<{
        type: string;
        data: unknown;
    }>;
}

// Placeholder for ClaudeRunner - will be implemented with @road-intel/claude-runner
interface ClaudeRunner {
    start(): Promise<void>;
    stop(): Promise<void>;
    send(content: string): Promise<ClaudeResponse>;
    getMemory(): { summary: string; messages: Message[] };
}

// =============================================================================
// State
// =============================================================================

let storage: ConversationStorage;
let exporter: StaticExporter;
let runner: ClaudeRunner | null = null;
let currentConversationId: string | null = null;
let isDryMode = false;

// =============================================================================
// Claude Runner Integration
// =============================================================================

async function initializeClaudeRunner(): Promise<void> {
    // Placeholder: In production, this would import and initialize @road-intel/claude-runner
    // const { ClaudeRunner } = await import('@road-intel/claude-runner');
    // runner = new ClaudeRunner({
    //     memory: {
    //         maxMessages: 50,
    //         compactionThreshold: 30,
    //         summaryModel: 'haiku'
    //     },
    //     tools: ['query', 'render', 'drilldown', 'export'],
    //     cwd: process.cwd()
    // });
    // await runner.start();

    // Mock runner for development
    runner = {
        start: async () => {},
        stop: async () => {},
        send: async (content: string): Promise<ClaudeResponse> => {
            // Mock response
            return {
                text: `Received: "${content}". This is a mock response. Connect @road-intel/claude-runner for real AI responses.`,
                html: `<div class="ri-message"><p>Received: "${content}"</p><p>This is a mock response. Connect @road-intel/claude-runner for real AI responses.</p></div>`,
                artifacts: [],
            };
        },
        getMemory: () => ({
            summary: 'No conversation history yet.',
            messages: [],
        }),
    };
}

// =============================================================================
// IPC Handler Setup
// =============================================================================

export function setupIpcHandlers(
    storageInstance: ConversationStorage,
    exporterInstance: StaticExporter,
    dryMode: boolean
): void {
    storage = storageInstance;
    exporter = exporterInstance;
    isDryMode = dryMode;

    // Initialize Claude runner
    initializeClaudeRunner().catch(console.error);

    // --------------------------------------------------------------------------
    // Claude Handlers
    // --------------------------------------------------------------------------

    /**
     * Handle sending a message to Claude
     * Channel: claude:send
     */
    ipcMain.handle('claude:send', async (event, payload: ClaudeSendPayload) => {
        const { content, conversationId } = payload;

        try {
            // Create new conversation if needed
            if (conversationId) {
                currentConversationId = conversationId;
            } else if (!currentConversationId) {
                const conversation = await storage.createConversation();
                currentConversationId = conversation.id;
                broadcastConversationsUpdate();
            }

            // Add user message to storage
            const userMessage: Message = {
                id: generateId(),
                role: 'user',
                content,
                timestamp: new Date().toISOString(),
            };
            await storage.addMessage(currentConversationId!, userMessage);

            // Send to Claude
            if (!runner) {
                throw new Error('Claude runner not initialized');
            }

            const response = await runner.send(content);

            // Add assistant message to storage
            const assistantMessage: Message = {
                id: generateId(),
                role: 'assistant',
                content: response.text,
                html: response.html,
                artifacts: response.artifacts,
                timestamp: new Date().toISOString(),
            };
            await storage.addMessage(currentConversationId!, assistantMessage);

            // Broadcast message to renderer
            broadcastToRenderer('claude:message', assistantMessage);

            // Update conversation title if this is the first message
            const conversation = await storage.getConversation(currentConversationId!);
            if (conversation && conversation.messages.length <= 2) {
                const title = content.slice(0, 50) + (content.length > 50 ? '...' : '');
                await storage.updateConversation(currentConversationId!, { title });
                broadcastConversationsUpdate();
            }

            return {
                success: true,
                message: assistantMessage,
                conversationId: currentConversationId,
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('Error sending to Claude:', errorMessage);
            return {
                success: false,
                error: errorMessage,
            };
        }
    });

    /**
     * Get Claude memory state
     * Channel: claude:memory
     */
    ipcMain.handle('claude:memory', async () => {
        if (!runner) {
            return { summary: '', messages: [] };
        }
        return runner.getMemory();
    });

    // --------------------------------------------------------------------------
    // Conversation Handlers
    // --------------------------------------------------------------------------

    /**
     * Load a specific conversation
     * Channel: conversation:load
     */
    ipcMain.handle('conversation:load', async (event, payload: ConversationLoadPayload) => {
        try {
            const conversation = await storage.getConversation(payload.id);
            if (conversation) {
                currentConversationId = conversation.id;
                return { success: true, conversation };
            }
            return { success: false, error: 'Conversation not found' };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    /**
     * List all conversations
     * Channel: conversations:list
     */
    ipcMain.handle('conversations:list', async () => {
        try {
            const conversations = await storage.listConversations();
            return { success: true, conversations };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    /**
     * Create a new conversation
     * Channel: conversation:create
     */
    ipcMain.handle('conversation:create', async () => {
        try {
            const conversation = await storage.createConversation();
            currentConversationId = conversation.id;
            broadcastConversationsUpdate();
            return { success: true, conversation };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    /**
     * Delete a conversation
     * Channel: conversation:delete
     */
    ipcMain.handle('conversation:delete', async (event, payload: { id: string }) => {
        try {
            await storage.deleteConversation(payload.id);
            if (currentConversationId === payload.id) {
                currentConversationId = null;
            }
            broadcastConversationsUpdate();
            return { success: true };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    /**
     * Clear current conversation messages
     * Channel: conversation:clear
     */
    ipcMain.handle('conversation:clear', async (event, payload: { id: string }) => {
        try {
            await storage.clearConversation(payload.id);
            return { success: true };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    // --------------------------------------------------------------------------
    // Export Handlers
    // --------------------------------------------------------------------------

    /**
     * Export conversations to static HTML
     * Channel: export:static
     */
    ipcMain.handle('export:static', async (event, payload: ExportStaticPayload) => {
        try {
            if (payload.chatId) {
                const outputPath = await exporter.exportConversation(payload.chatId);
                return { success: true, path: outputPath };
            } else {
                const outputPath = await exporter.exportAll();
                return { success: true, path: outputPath };
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            return { success: false, error: errorMessage };
        }
    });

    /**
     * Get export status/path
     * Channel: export:status
     */
    ipcMain.handle('export:status', async () => {
        return {
            isDryMode,
            exportPath: exporter.getExportPath(),
        };
    });

    // --------------------------------------------------------------------------
    // App State Handlers
    // --------------------------------------------------------------------------

    /**
     * Get current app state
     * Channel: app:state
     */
    ipcMain.handle('app:state', async () => {
        return {
            isDryMode,
            currentConversationId,
            version: process.env.npm_package_version || '0.1.0',
        };
    });
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Broadcast message to all renderer windows
 */
function broadcastToRenderer(channel: string, data: unknown): void {
    const windows = BrowserWindow.getAllWindows();
    for (const window of windows) {
        window.webContents.send(channel, data);
    }
}

/**
 * Broadcast conversations list update
 */
async function broadcastConversationsUpdate(): Promise<void> {
    try {
        const conversations = await storage.listConversations();
        broadcastToRenderer('conversations:updated', conversations);
    } catch (error) {
        console.error('Error broadcasting conversations update:', error);
    }
}

/**
 * Generate unique ID
 */
function generateId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

// =============================================================================
// Cleanup
// =============================================================================

export async function cleanupIpcHandlers(): Promise<void> {
    if (runner) {
        await runner.stop();
        runner = null;
    }

    // Remove all handlers
    ipcMain.removeHandler('claude:send');
    ipcMain.removeHandler('claude:memory');
    ipcMain.removeHandler('conversation:load');
    ipcMain.removeHandler('conversations:list');
    ipcMain.removeHandler('conversation:create');
    ipcMain.removeHandler('conversation:delete');
    ipcMain.removeHandler('conversation:clear');
    ipcMain.removeHandler('export:static');
    ipcMain.removeHandler('export:status');
    ipcMain.removeHandler('app:state');
}
