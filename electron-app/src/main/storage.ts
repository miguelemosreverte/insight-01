/**
 * Road Intelligence Platform - Conversation Storage
 * Persistence layer for conversations and chat history
 */

import { app } from 'electron';
import * as fs from 'fs/promises';
import * as path from 'path';

// =============================================================================
// Types
// =============================================================================

export interface Message {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    html?: string;
    artifacts?: Array<{
        type: string;
        data: unknown;
    }>;
    timestamp: string;
}

export interface Conversation {
    id: string;
    title: string;
    messages: Message[];
    createdAt: string;
    updatedAt: string;
    summary?: string;
}

export interface ConversationSummary {
    id: string;
    title: string;
    messageCount: number;
    createdAt: string;
    updatedAt: string;
    preview?: string;
}

export interface AppConfig {
    theme: 'light' | 'dark' | 'system';
    lastConversationId?: string;
    exportPath?: string;
}

// =============================================================================
// Storage Implementation
// =============================================================================

export class ConversationStorage {
    private dataPath: string;
    private conversationsPath: string;
    private summariesPath: string;
    private configPath: string;
    private isDryMode: boolean;
    private cache: Map<string, Conversation> = new Map();

    constructor(dryMode = false) {
        this.isDryMode = dryMode;

        // Get app data directory based on platform
        const userDataPath = app.getPath('userData');
        this.dataPath = path.join(userDataPath, 'road-intel');
        this.conversationsPath = path.join(this.dataPath, 'conversations');
        this.summariesPath = path.join(this.dataPath, 'summaries');
        this.configPath = path.join(this.dataPath, 'config.json');
    }

    /**
     * Initialize storage directories
     */
    async initialize(): Promise<void> {
        if (this.isDryMode) {
            console.log('[Storage] Dry mode - skipping directory creation');
            return;
        }

        try {
            await fs.mkdir(this.conversationsPath, { recursive: true });
            await fs.mkdir(this.summariesPath, { recursive: true });
            console.log('[Storage] Initialized at:', this.dataPath);
        } catch (error) {
            console.error('[Storage] Failed to initialize:', error);
            throw error;
        }
    }

    /**
     * Get storage path
     */
    getStoragePath(): string {
        return this.dataPath;
    }

    // -------------------------------------------------------------------------
    // Conversation Operations
    // -------------------------------------------------------------------------

    /**
     * Create a new conversation
     */
    async createConversation(title?: string): Promise<Conversation> {
        const id = this.generateId();
        const now = new Date().toISOString();

        const conversation: Conversation = {
            id,
            title: title || 'New Conversation',
            messages: [],
            createdAt: now,
            updatedAt: now,
        };

        // Cache it
        this.cache.set(id, conversation);

        // Persist to disk
        await this.saveConversation(conversation);

        return conversation;
    }

    /**
     * Get a conversation by ID
     */
    async getConversation(id: string): Promise<Conversation | null> {
        // Check cache first
        if (this.cache.has(id)) {
            return this.cache.get(id)!;
        }

        // Load from disk
        if (this.isDryMode) {
            return null;
        }

        const filePath = this.getConversationPath(id);

        try {
            const data = await fs.readFile(filePath, 'utf-8');
            const conversation = JSON.parse(data) as Conversation;
            this.cache.set(id, conversation);
            return conversation;
        } catch {
            return null;
        }
    }

    /**
     * Update conversation properties
     */
    async updateConversation(
        id: string,
        updates: Partial<Pick<Conversation, 'title' | 'summary'>>
    ): Promise<Conversation | null> {
        const conversation = await this.getConversation(id);
        if (!conversation) {
            return null;
        }

        const updated: Conversation = {
            ...conversation,
            ...updates,
            updatedAt: new Date().toISOString(),
        };

        this.cache.set(id, updated);
        await this.saveConversation(updated);

        return updated;
    }

    /**
     * Add a message to a conversation
     */
    async addMessage(conversationId: string, message: Message): Promise<void> {
        const conversation = await this.getConversation(conversationId);
        if (!conversation) {
            throw new Error(`Conversation not found: ${conversationId}`);
        }

        conversation.messages.push(message);
        conversation.updatedAt = new Date().toISOString();

        this.cache.set(conversationId, conversation);
        await this.saveConversation(conversation);
    }

    /**
     * List all conversations (summaries only)
     */
    async listConversations(): Promise<ConversationSummary[]> {
        if (this.isDryMode) {
            // Return cached conversations in dry mode
            return Array.from(this.cache.values()).map(this.toSummary);
        }

        try {
            const files = await fs.readdir(this.conversationsPath);
            const summaries: ConversationSummary[] = [];

            for (const file of files) {
                if (!file.endsWith('.json')) continue;

                const id = file.replace('.json', '');

                // Check cache first
                if (this.cache.has(id)) {
                    summaries.push(this.toSummary(this.cache.get(id)!));
                    continue;
                }

                // Load from disk
                try {
                    const filePath = path.join(this.conversationsPath, file);
                    const data = await fs.readFile(filePath, 'utf-8');
                    const conversation = JSON.parse(data) as Conversation;
                    this.cache.set(id, conversation);
                    summaries.push(this.toSummary(conversation));
                } catch {
                    console.warn(`[Storage] Failed to load conversation: ${file}`);
                }
            }

            // Sort by updated date, newest first
            summaries.sort((a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            );

            return summaries;
        } catch {
            return [];
        }
    }

    /**
     * Delete a conversation
     */
    async deleteConversation(id: string): Promise<void> {
        this.cache.delete(id);

        if (this.isDryMode) {
            return;
        }

        const filePath = this.getConversationPath(id);
        const summaryPath = this.getSummaryPath(id);

        try {
            await fs.unlink(filePath);
        } catch {
            // File may not exist
        }

        try {
            await fs.unlink(summaryPath);
        } catch {
            // Summary may not exist
        }
    }

    /**
     * Clear all messages from a conversation
     */
    async clearConversation(id: string): Promise<void> {
        const conversation = await this.getConversation(id);
        if (!conversation) {
            throw new Error(`Conversation not found: ${id}`);
        }

        conversation.messages = [];
        conversation.updatedAt = new Date().toISOString();
        conversation.summary = undefined;

        this.cache.set(id, conversation);
        await this.saveConversation(conversation);
    }

    // -------------------------------------------------------------------------
    // Summary Operations
    // -------------------------------------------------------------------------

    /**
     * Save a conversation summary (for memory compaction)
     */
    async saveSummary(conversationId: string, summary: string): Promise<void> {
        // Update the conversation
        await this.updateConversation(conversationId, { summary });

        // Also save as separate file for quick access
        if (this.isDryMode) {
            return;
        }

        const summaryPath = this.getSummaryPath(conversationId);
        const data = {
            conversationId,
            summary,
            createdAt: new Date().toISOString(),
        };

        await fs.writeFile(summaryPath, JSON.stringify(data, null, 2), 'utf-8');
    }

    /**
     * Get a conversation summary
     */
    async getSummary(conversationId: string): Promise<string | null> {
        const conversation = await this.getConversation(conversationId);
        return conversation?.summary || null;
    }

    // -------------------------------------------------------------------------
    // Config Operations
    // -------------------------------------------------------------------------

    /**
     * Get app configuration
     */
    async getConfig(): Promise<AppConfig> {
        if (this.isDryMode) {
            return { theme: 'system' };
        }

        try {
            const data = await fs.readFile(this.configPath, 'utf-8');
            return JSON.parse(data) as AppConfig;
        } catch {
            return { theme: 'system' };
        }
    }

    /**
     * Save app configuration
     */
    async saveConfig(config: AppConfig): Promise<void> {
        if (this.isDryMode) {
            return;
        }

        await fs.writeFile(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
    }

    // -------------------------------------------------------------------------
    // Private Helpers
    // -------------------------------------------------------------------------

    private getConversationPath(id: string): string {
        return path.join(this.conversationsPath, `${id}.json`);
    }

    private getSummaryPath(id: string): string {
        return path.join(this.summariesPath, `${id}-summary.json`);
    }

    private async saveConversation(conversation: Conversation): Promise<void> {
        if (this.isDryMode) {
            console.log('[Storage] Dry mode - skipping save for:', conversation.id);
            return;
        }

        const filePath = this.getConversationPath(conversation.id);
        await fs.writeFile(filePath, JSON.stringify(conversation, null, 2), 'utf-8');
    }

    private toSummary(conversation: Conversation): ConversationSummary {
        const lastMessage = conversation.messages[conversation.messages.length - 1];
        return {
            id: conversation.id,
            title: conversation.title,
            messageCount: conversation.messages.length,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt,
            preview: lastMessage?.content.slice(0, 100),
        };
    }

    private generateId(): string {
        return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    }
}
