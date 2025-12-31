/**
 * Memory Types for Claude Runner
 *
 * Defines the data structures for conversation memory management,
 * message tracking, and state persistence.
 */

// =============================================================================
// Message Types
// =============================================================================

/**
 * Role of the message sender
 */
export type MessageRole = 'user' | 'assistant' | 'system';

/**
 * A single message in the conversation
 */
export interface Message {
    id: string;
    role: MessageRole;
    content: string;
    timestamp: Date;
    tokenCount?: number;
    metadata?: MessageMetadata;
}

/**
 * Metadata attached to a message
 */
export interface MessageMetadata {
    /** Tool calls made in this message */
    toolCalls?: ToolCall[];
    /** Artifacts generated (charts, tables, etc.) */
    artifacts?: Artifact[];
    /** Entities mentioned (roads, locations, etc.) */
    entities?: Entity[];
    /** Whether this message was compacted from multiple messages */
    isCompacted?: boolean;
    /** Original message IDs if this is a summary */
    originalMessageIds?: string[];
}

/**
 * A tool call made by the assistant
 */
export interface ToolCall {
    id: string;
    name: string;
    input: Record<string, unknown>;
    output?: unknown;
    durationMs?: number;
    error?: string;
}

/**
 * An artifact generated during the conversation
 */
export interface Artifact {
    id: string;
    type: 'chart' | 'map' | 'table' | 'timeline' | 'kpi' | 'html' | 'file';
    title?: string;
    data?: unknown;
    html?: string;
    path?: string;
}

/**
 * An entity mentioned in the conversation
 */
export interface Entity {
    type: 'road' | 'state' | 'county' | 'event' | 'location' | 'date';
    value: string;
    normalized?: string;
}

// =============================================================================
// Memory Types
// =============================================================================

/**
 * Complete memory state
 */
export interface Memory {
    /** Unique session identifier */
    sessionId: string;
    /** Summary of compacted/older messages */
    summary: string | null;
    /** Active message window */
    messages: Message[];
    /** Total message count (including compacted) */
    totalMessageCount: number;
    /** Total token count estimate */
    totalTokenCount: number;
    /** Preserved entities across compactions */
    persistentEntities: Entity[];
    /** Preserved artifact references */
    artifactReferences: ArtifactReference[];
    /** When the session started */
    createdAt: Date;
    /** Last activity timestamp */
    updatedAt: Date;
}

/**
 * Reference to an artifact (preserved during compaction)
 */
export interface ArtifactReference {
    artifactId: string;
    messageId: string;
    description: string;
    type: Artifact['type'];
}

// =============================================================================
// Conversation State Types
// =============================================================================

/**
 * Current state of the conversation for context
 */
export interface ConversationState {
    /** Current focus/topic of discussion */
    currentTopic?: string;
    /** Drill-down depth level */
    drillDownLevel: number;
    /** Focused entity (if drilling down) */
    focusedEntity?: Entity;
    /** Active filters applied */
    activeFilters: FilterState;
    /** Last query executed */
    lastQuery?: QueryState;
    /** Pending actions/suggestions */
    pendingSuggestions: Suggestion[];
}

/**
 * Filter state for queries
 */
export interface FilterState {
    state?: string;
    county?: string;
    roadName?: string;
    eventType?: 'closure' | 'roadwork' | 'incident';
    dateRange?: {
        start: string;
        end: string;
    };
    severity?: number;
}

/**
 * State of the last executed query
 */
export interface QueryState {
    sql: string;
    params: unknown[];
    resultCount: number;
    executedAt: Date;
    durationMs: number;
}

/**
 * A suggested next action
 */
export interface Suggestion {
    id: string;
    action: string;
    description: string;
    priority: number;
}

// =============================================================================
// Compaction Types
// =============================================================================

/**
 * Options for memory compaction
 */
export interface CompactionOptions {
    /** Preserve artifact references in summary */
    preserveArtifacts?: boolean;
    /** Preserve entity mentions in summary */
    preserveEntities?: boolean;
    /** Maximum tokens for the summary */
    maxSummaryTokens?: number;
    /** Minimum messages to keep in active window */
    minActiveMessages?: number;
}

/**
 * Result of a compaction operation
 */
export interface CompactionResult {
    /** New summary text */
    summary: string;
    /** Number of messages compacted */
    messagesCompacted: number;
    /** Tokens saved */
    tokensSaved: number;
    /** Entities preserved */
    preservedEntities: Entity[];
    /** Artifacts preserved */
    preservedArtifacts: ArtifactReference[];
}

// =============================================================================
// Memory Configuration
// =============================================================================

/**
 * Configuration for memory management
 */
export interface MemoryConfig {
    /** Maximum messages to keep in active window */
    maxMessages: number;
    /** Threshold to trigger compaction */
    compactionThreshold: number;
    /** Maximum total tokens before forced compaction */
    maxTotalTokens: number;
    /** Model to use for summarization */
    summaryModel: 'haiku' | 'sonnet' | 'opus';
    /** Default compaction options */
    defaultCompactionOptions: CompactionOptions;
}

/**
 * Default memory configuration
 */
export const DEFAULT_MEMORY_CONFIG: MemoryConfig = {
    maxMessages: 50,
    compactionThreshold: 30,
    maxTotalTokens: 100000,
    summaryModel: 'haiku',
    defaultCompactionOptions: {
        preserveArtifacts: true,
        preserveEntities: true,
        maxSummaryTokens: 500,
        minActiveMessages: 10,
    },
};

// =============================================================================
// Serialization Types
// =============================================================================

/**
 * Serialized memory state for persistence
 */
export interface SerializedMemory {
    sessionId: string;
    summary: string | null;
    messages: SerializedMessage[];
    totalMessageCount: number;
    totalTokenCount: number;
    persistentEntities: Entity[];
    artifactReferences: ArtifactReference[];
    createdAt: string;
    updatedAt: string;
}

/**
 * Serialized message for persistence
 */
export interface SerializedMessage {
    id: string;
    role: MessageRole;
    content: string;
    timestamp: string;
    tokenCount?: number;
    metadata?: MessageMetadata;
}

/**
 * Convert Memory to serializable format
 */
export function serializeMemory(memory: Memory): SerializedMemory {
    return {
        ...memory,
        messages: memory.messages.map(serializeMessage),
        createdAt: memory.createdAt.toISOString(),
        updatedAt: memory.updatedAt.toISOString(),
    };
}

/**
 * Convert serialized format to Memory
 */
export function deserializeMemory(data: SerializedMemory): Memory {
    return {
        ...data,
        messages: data.messages.map(deserializeMessage),
        createdAt: new Date(data.createdAt),
        updatedAt: new Date(data.updatedAt),
    };
}

/**
 * Serialize a message
 */
export function serializeMessage(message: Message): SerializedMessage {
    return {
        ...message,
        timestamp: message.timestamp.toISOString(),
    };
}

/**
 * Deserialize a message
 */
export function deserializeMessage(data: SerializedMessage): Message {
    return {
        ...data,
        timestamp: new Date(data.timestamp),
    };
}
