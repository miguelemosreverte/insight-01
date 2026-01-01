/**
 * Type declarations for the renderer process
 */

interface Message {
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

interface Conversation {
    id: string;
    title: string;
    messages: Message[];
    createdAt: string;
    updatedAt: string;
    summary?: string;
}

interface ConversationSummary {
    id: string;
    title: string;
    messageCount: number;
    createdAt: string;
    updatedAt: string;
    preview?: string;
}

interface ClaudeSendResult {
    success: boolean;
    message?: Message;
    conversationId?: string;
    error?: string;
}

interface ConversationLoadResult {
    success: boolean;
    conversation?: Conversation;
    error?: string;
}

interface ConversationListResult {
    success: boolean;
    conversations?: ConversationSummary[];
    error?: string;
}

interface ExportResult {
    success: boolean;
    path?: string;
    error?: string;
}

interface MemoryState {
    summary: string;
    messages: Message[];
}

interface AppState {
    isDryMode: boolean;
    currentConversationId: string | null;
    version: string;
}

interface RoadIntelApi {
    sendMessage(content: string, conversationId?: string): Promise<ClaudeSendResult>;
    getMemory(): Promise<MemoryState>;
    onClaudeMessage(callback: (message: Message) => void): () => void;
    loadConversation(id: string): Promise<ConversationLoadResult>;
    listConversations(): Promise<ConversationListResult>;
    createConversation(): Promise<ConversationLoadResult>;
    deleteConversation(id: string): Promise<{ success: boolean; error?: string }>;
    clearConversation(id: string): Promise<{ success: boolean; error?: string }>;
    onConversationsUpdated(callback: (conversations: ConversationSummary[]) => void): () => void;
    exportStatic(chatId?: string): Promise<ExportResult>;
    getExportStatus(): Promise<{ isDryMode: boolean; exportPath: string }>;
    onExportComplete(callback: (result: { success: boolean; error?: string }) => void): () => void;
    getAppState(): Promise<AppState>;
    onMenuNewConversation(callback: () => void): () => void;
    onMenuExportCurrent(callback: () => void): () => void;
    onMenuClearConversation(callback: () => void): () => void;
    onMenuDeleteConversation(callback: () => void): () => void;
    onMenuShowMemory(callback: () => void): () => void;
}

declare global {
    interface Window {
        roadIntel: RoadIntelApi;
    }
}

export {};
