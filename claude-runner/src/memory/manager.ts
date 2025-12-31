/**
 * Memory Manager for Claude Runner
 *
 * Implements sliding window memory management with automatic compaction.
 * Tracks messages, entities, and artifacts across the conversation.
 */

import { randomUUID } from 'node:crypto';
import type {
    Memory,
    Message,
    MessageRole,
    MessageMetadata,
    Entity,
    Artifact,
    ArtifactReference,
    ConversationState,
    FilterState,
    Suggestion,
    MemoryConfig,
    CompactionOptions,
    CompactionResult,
    SerializedMemory,
} from './types.js';
import {
    DEFAULT_MEMORY_CONFIG,
    serializeMemory,
    deserializeMemory,
} from './types.js';
import { Compactor } from './compactor.js';

// =============================================================================
// Memory Manager Class
// =============================================================================

/**
 * Manages conversation memory with sliding window and compaction
 */
export class MemoryManager {
    private memory: Memory;
    private state: ConversationState;
    private config: MemoryConfig;
    private compactor: Compactor;

    constructor(config: Partial<MemoryConfig> = {}) {
        this.config = { ...DEFAULT_MEMORY_CONFIG, ...config };
        this.compactor = new Compactor(this.config.summaryModel);
        this.memory = this.createEmptyMemory();
        this.state = this.createEmptyState();
    }

    // =========================================================================
    // Memory Access
    // =========================================================================

    /**
     * Get the current memory state
     */
    getMemory(): Memory {
        return {
            ...this.memory,
            messages: [...this.memory.messages],
            persistentEntities: [...this.memory.persistentEntities],
            artifactReferences: [...this.memory.artifactReferences],
        };
    }

    /**
     * Get the current conversation state
     */
    getState(): ConversationState {
        return { ...this.state };
    }

    /**
     * Get messages formatted for Claude API
     */
    getMessagesForApi(): Array<{ role: 'user' | 'assistant'; content: string }> {
        const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

        // Add summary as system context if present
        if (this.memory.summary) {
            messages.push({
                role: 'user',
                content: `[Previous conversation summary]\n${this.memory.summary}`,
            });
            messages.push({
                role: 'assistant',
                content: 'I understand. I have context from our previous discussion. How can I help you?',
            });
        }

        // Add active messages
        for (const msg of this.memory.messages) {
            if (msg.role === 'user' || msg.role === 'assistant') {
                messages.push({
                    role: msg.role,
                    content: msg.content,
                });
            }
        }

        return messages;
    }

    /**
     * Get the session ID
     */
    getSessionId(): string {
        return this.memory.sessionId;
    }

    // =========================================================================
    // Message Management
    // =========================================================================

    /**
     * Add a message to memory
     */
    addMessage(
        role: MessageRole,
        content: string,
        metadata?: MessageMetadata
    ): Message {
        const message: Message = {
            id: randomUUID(),
            role,
            content,
            timestamp: new Date(),
            tokenCount: this.estimateTokens(content),
            metadata,
        };

        this.memory.messages.push(message);
        this.memory.totalMessageCount++;
        this.memory.totalTokenCount += message.tokenCount ?? 0;
        this.memory.updatedAt = new Date();

        // Extract and store entities
        if (metadata?.entities) {
            this.mergeEntities(metadata.entities);
        }

        // Store artifact references
        if (metadata?.artifacts) {
            this.addArtifactReferences(message.id, metadata.artifacts);
        }

        // Update conversation state
        this.updateStateFromMessage(message);

        // Check if compaction is needed
        if (this.shouldCompact()) {
            // Schedule async compaction
            this.compactAsync().catch(console.error);
        }

        return message;
    }

    /**
     * Add a user message
     */
    addUserMessage(content: string, metadata?: MessageMetadata): Message {
        return this.addMessage('user', content, metadata);
    }

    /**
     * Add an assistant message
     */
    addAssistantMessage(content: string, metadata?: MessageMetadata): Message {
        return this.addMessage('assistant', content, metadata);
    }

    /**
     * Add a system message
     */
    addSystemMessage(content: string): Message {
        return this.addMessage('system', content);
    }

    /**
     * Get the last N messages
     */
    getRecentMessages(count: number): Message[] {
        return this.memory.messages.slice(-count);
    }

    /**
     * Get messages by role
     */
    getMessagesByRole(role: MessageRole): Message[] {
        return this.memory.messages.filter((m) => m.role === role);
    }

    // =========================================================================
    // Entity Management
    // =========================================================================

    /**
     * Get all persistent entities
     */
    getEntities(): Entity[] {
        return [...this.memory.persistentEntities];
    }

    /**
     * Get entities by type
     */
    getEntitiesByType(type: Entity['type']): Entity[] {
        return this.memory.persistentEntities.filter((e) => e.type === type);
    }

    /**
     * Add entities to persistent storage
     */
    addEntities(entities: Entity[]): void {
        this.mergeEntities(entities);
    }

    /**
     * Merge new entities with existing ones (avoid duplicates)
     */
    private mergeEntities(newEntities: Entity[]): void {
        for (const entity of newEntities) {
            const exists = this.memory.persistentEntities.some(
                (e) => e.type === entity.type && e.value === entity.value
            );
            if (!exists) {
                this.memory.persistentEntities.push(entity);
            }
        }
    }

    // =========================================================================
    // Artifact Management
    // =========================================================================

    /**
     * Get all artifact references
     */
    getArtifactReferences(): ArtifactReference[] {
        return [...this.memory.artifactReferences];
    }

    /**
     * Add artifact references from a message
     */
    private addArtifactReferences(messageId: string, artifacts: Artifact[]): void {
        for (const artifact of artifacts) {
            this.memory.artifactReferences.push({
                artifactId: artifact.id,
                messageId,
                description: artifact.title ?? `${artifact.type} artifact`,
                type: artifact.type,
            });
        }
    }

    // =========================================================================
    // Conversation State
    // =========================================================================

    /**
     * Update current topic
     */
    setCurrentTopic(topic: string): void {
        this.state.currentTopic = topic;
    }

    /**
     * Update drill-down level
     */
    setDrillDownLevel(level: number): void {
        this.state.drillDownLevel = level;
    }

    /**
     * Set focused entity
     */
    setFocusedEntity(entity: Entity | undefined): void {
        this.state.focusedEntity = entity;
    }

    /**
     * Update active filters
     */
    setFilters(filters: Partial<FilterState>): void {
        this.state.activeFilters = {
            ...this.state.activeFilters,
            ...filters,
        };
    }

    /**
     * Clear all filters
     */
    clearFilters(): void {
        this.state.activeFilters = {};
    }

    /**
     * Add a suggestion
     */
    addSuggestion(suggestion: Omit<Suggestion, 'id'>): void {
        this.state.pendingSuggestions.push({
            ...suggestion,
            id: randomUUID(),
        });
    }

    /**
     * Clear suggestions
     */
    clearSuggestions(): void {
        this.state.pendingSuggestions = [];
    }

    /**
     * Update state based on message content
     */
    private updateStateFromMessage(message: Message): void {
        // Extract topic hints from user messages
        if (message.role === 'user') {
            // Simple topic extraction (could be enhanced with NLP)
            const content = message.content.toLowerCase();
            if (content.includes('roadwork')) {
                this.state.activeFilters.eventType = 'roadwork';
            } else if (content.includes('closure')) {
                this.state.activeFilters.eventType = 'closure';
            } else if (content.includes('incident')) {
                this.state.activeFilters.eventType = 'incident';
            }

            // Extract state mentions
            const stateMatch = content.match(/\b([A-Z]{2})\b/);
            if (stateMatch) {
                this.state.activeFilters.state = stateMatch[1];
            }
        }

        // Track drill-down progression
        if (message.metadata?.toolCalls) {
            for (const call of message.metadata.toolCalls) {
                if (call.name === 'drilldown') {
                    this.state.drillDownLevel++;
                }
            }
        }
    }

    // =========================================================================
    // Compaction
    // =========================================================================

    /**
     * Check if compaction is needed
     */
    shouldCompact(): boolean {
        return (
            this.memory.messages.length > this.config.compactionThreshold ||
            this.memory.totalTokenCount > this.config.maxTotalTokens
        );
    }

    /**
     * Perform memory compaction
     */
    async compact(options?: CompactionOptions): Promise<CompactionResult> {
        const opts = { ...this.config.defaultCompactionOptions, ...options };
        const minActive = opts.minActiveMessages ?? 10;

        // Get messages to compact
        const messagesToCompact = this.memory.messages.slice(
            0,
            Math.max(0, this.memory.messages.length - minActive)
        );

        if (messagesToCompact.length === 0) {
            return {
                summary: this.memory.summary ?? '',
                messagesCompacted: 0,
                tokensSaved: 0,
                preservedEntities: [],
                preservedArtifacts: [],
            };
        }

        // Generate new summary
        const result = await this.compactor.compactMessages(
            messagesToCompact,
            this.memory.summary,
            opts
        );

        // Update memory
        this.memory.summary = result.summary;
        this.memory.messages = this.memory.messages.slice(-minActive);
        this.memory.totalTokenCount -= result.tokensSaved;

        // Merge preserved entities
        this.mergeEntities(result.preservedEntities);

        return result;
    }

    /**
     * Perform compaction asynchronously (non-blocking)
     */
    private async compactAsync(): Promise<void> {
        try {
            await this.compact();
        } catch (error) {
            console.error('[MemoryManager] Compaction failed:', error);
        }
    }

    // =========================================================================
    // Serialization
    // =========================================================================

    /**
     * Serialize memory for persistence
     */
    serialize(): SerializedMemory {
        return serializeMemory(this.memory);
    }

    /**
     * Restore memory from serialized state
     */
    restore(data: SerializedMemory): void {
        this.memory = deserializeMemory(data);
    }

    /**
     * Export memory as JSON string
     */
    toJSON(): string {
        return JSON.stringify(this.serialize(), null, 2);
    }

    /**
     * Import memory from JSON string
     */
    fromJSON(json: string): void {
        const data = JSON.parse(json) as SerializedMemory;
        this.restore(data);
    }

    // =========================================================================
    // Reset
    // =========================================================================

    /**
     * Reset memory to empty state
     */
    reset(): void {
        this.memory = this.createEmptyMemory();
        this.state = this.createEmptyState();
    }

    /**
     * Start a new session (preserves summary)
     */
    newSession(): void {
        const summary = this.memory.summary;
        const entities = this.memory.persistentEntities;
        this.memory = this.createEmptyMemory();
        this.memory.summary = summary;
        this.memory.persistentEntities = entities;
        this.state = this.createEmptyState();
    }

    // =========================================================================
    // Private Helpers
    // =========================================================================

    /**
     * Create empty memory state
     */
    private createEmptyMemory(): Memory {
        return {
            sessionId: randomUUID(),
            summary: null,
            messages: [],
            totalMessageCount: 0,
            totalTokenCount: 0,
            persistentEntities: [],
            artifactReferences: [],
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    }

    /**
     * Create empty conversation state
     */
    private createEmptyState(): ConversationState {
        return {
            drillDownLevel: 0,
            activeFilters: {},
            pendingSuggestions: [],
        };
    }

    /**
     * Estimate token count for a string
     * Uses a simple approximation: ~4 characters per token
     */
    private estimateTokens(text: string): number {
        return Math.ceil(text.length / 4);
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new MemoryManager instance
 */
export function createMemoryManager(config?: Partial<MemoryConfig>): MemoryManager {
    return new MemoryManager(config);
}
