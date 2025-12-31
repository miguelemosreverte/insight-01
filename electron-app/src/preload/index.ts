/**
 * Road Intelligence Platform - Preload Script
 * Secure contextBridge exposing typed API to renderer
 */

import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

// =============================================================================
// Types
// =============================================================================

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

// =============================================================================
// API Definition
// =============================================================================

/**
 * Typed API exposed to the renderer process
 */
const roadIntelApi = {
    // -------------------------------------------------------------------------
    // Claude Communication
    // -------------------------------------------------------------------------

    /**
     * Send a message to Claude
     */
    sendMessage: async (content: string, conversationId?: string): Promise<ClaudeSendResult> => {
        return ipcRenderer.invoke('claude:send', { content, conversationId });
    },

    /**
     * Get Claude memory state
     */
    getMemory: async (): Promise<MemoryState> => {
        return ipcRenderer.invoke('claude:memory');
    },

    /**
     * Subscribe to Claude messages
     */
    onClaudeMessage: (callback: (message: Message) => void): (() => void) => {
        const handler = (_event: IpcRendererEvent, message: Message) => callback(message);
        ipcRenderer.on('claude:message', handler);
        return () => ipcRenderer.removeListener('claude:message', handler);
    },

    // -------------------------------------------------------------------------
    // Conversation Management
    // -------------------------------------------------------------------------

    /**
     * Load a conversation by ID
     */
    loadConversation: async (id: string): Promise<ConversationLoadResult> => {
        return ipcRenderer.invoke('conversation:load', { id });
    },

    /**
     * List all conversations
     */
    listConversations: async (): Promise<ConversationListResult> => {
        return ipcRenderer.invoke('conversations:list');
    },

    /**
     * Create a new conversation
     */
    createConversation: async (): Promise<ConversationLoadResult> => {
        return ipcRenderer.invoke('conversation:create');
    },

    /**
     * Delete a conversation
     */
    deleteConversation: async (id: string): Promise<{ success: boolean; error?: string }> => {
        return ipcRenderer.invoke('conversation:delete', { id });
    },

    /**
     * Clear conversation messages
     */
    clearConversation: async (id: string): Promise<{ success: boolean; error?: string }> => {
        return ipcRenderer.invoke('conversation:clear', { id });
    },

    /**
     * Subscribe to conversation list updates
     */
    onConversationsUpdated: (callback: (conversations: ConversationSummary[]) => void): (() => void) => {
        const handler = (_event: IpcRendererEvent, conversations: ConversationSummary[]) => callback(conversations);
        ipcRenderer.on('conversations:updated', handler);
        return () => ipcRenderer.removeListener('conversations:updated', handler);
    },

    // -------------------------------------------------------------------------
    // Export
    // -------------------------------------------------------------------------

    /**
     * Export conversations to static HTML
     */
    exportStatic: async (chatId?: string): Promise<ExportResult> => {
        return ipcRenderer.invoke('export:static', { chatId });
    },

    /**
     * Get export status
     */
    getExportStatus: async (): Promise<{ isDryMode: boolean; exportPath: string }> => {
        return ipcRenderer.invoke('export:status');
    },

    /**
     * Subscribe to export completion
     */
    onExportComplete: (callback: (result: { success: boolean; error?: string }) => void): (() => void) => {
        const handler = (_event: IpcRendererEvent, result: { success: boolean; error?: string }) => callback(result);
        ipcRenderer.on('export:complete', handler);
        return () => ipcRenderer.removeListener('export:complete', handler);
    },

    // -------------------------------------------------------------------------
    // App State
    // -------------------------------------------------------------------------

    /**
     * Get current app state
     */
    getAppState: async (): Promise<AppState> => {
        return ipcRenderer.invoke('app:state');
    },

    // -------------------------------------------------------------------------
    // Menu Events
    // -------------------------------------------------------------------------

    /**
     * Subscribe to menu: new conversation
     */
    onMenuNewConversation: (callback: () => void): (() => void) => {
        const handler = () => callback();
        ipcRenderer.on('menu:new-conversation', handler);
        return () => ipcRenderer.removeListener('menu:new-conversation', handler);
    },

    /**
     * Subscribe to menu: export current
     */
    onMenuExportCurrent: (callback: () => void): (() => void) => {
        const handler = () => callback();
        ipcRenderer.on('menu:export-current', handler);
        return () => ipcRenderer.removeListener('menu:export-current', handler);
    },

    /**
     * Subscribe to menu: clear conversation
     */
    onMenuClearConversation: (callback: () => void): (() => void) => {
        const handler = () => callback();
        ipcRenderer.on('menu:clear-conversation', handler);
        return () => ipcRenderer.removeListener('menu:clear-conversation', handler);
    },

    /**
     * Subscribe to menu: delete conversation
     */
    onMenuDeleteConversation: (callback: () => void): (() => void) => {
        const handler = () => callback();
        ipcRenderer.on('menu:delete-conversation', handler);
        return () => ipcRenderer.removeListener('menu:delete-conversation', handler);
    },

    /**
     * Subscribe to menu: show memory
     */
    onMenuShowMemory: (callback: () => void): (() => void) => {
        const handler = () => callback();
        ipcRenderer.on('menu:show-memory', handler);
        return () => ipcRenderer.removeListener('menu:show-memory', handler);
    },
};

// =============================================================================
// Expose API
// =============================================================================

// Expose the API to the renderer process under window.roadIntel
contextBridge.exposeInMainWorld('roadIntel', roadIntelApi);

// =============================================================================
// Type Declaration for Renderer
// =============================================================================

// This type is for documentation - actual type should be in a .d.ts file
export type RoadIntelApi = typeof roadIntelApi;

// Declare global for TypeScript
declare global {
    interface Window {
        roadIntel: typeof roadIntelApi;
    }
}
