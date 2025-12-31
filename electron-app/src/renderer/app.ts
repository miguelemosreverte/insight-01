/**
 * Road Intelligence Platform - Renderer Application
 * Main application logic for the chat interface
 */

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

interface AppState {
    currentConversation: Conversation | null;
    conversations: ConversationSummary[];
    isLoading: boolean;
    isDryMode: boolean;
}

// =============================================================================
// Application State
// =============================================================================

const state: AppState = {
    currentConversation: null,
    conversations: [],
    isLoading: false,
    isDryMode: false,
};

// =============================================================================
// DOM Elements
// =============================================================================

const elements = {
    // Sidebar
    sidebar: document.getElementById('sidebar')!,
    conversationList: document.getElementById('conversation-list')!,
    conversationsLoading: document.getElementById('conversations-loading')!,
    newConversationBtn: document.getElementById('new-conversation-btn')!,
    exportAllBtn: document.getElementById('export-all-btn')!,
    modeIndicator: document.getElementById('mode-indicator')!,

    // Main
    chatHeader: document.getElementById('chat-header')!,
    chatTitle: document.getElementById('chat-title')!,
    messages: document.getElementById('messages')!,
    welcomeMessage: document.getElementById('welcome-message')!,

    // Input
    inputForm: document.getElementById('input-form')! as HTMLFormElement,
    messageInput: document.getElementById('message-input')! as HTMLTextAreaElement,
    sendBtn: document.getElementById('send-btn')! as HTMLButtonElement,

    // Actions
    memoryBtn: document.getElementById('memory-btn')!,
    exportBtn: document.getElementById('export-btn')!,

    // Modal
    memoryModal: document.getElementById('memory-modal')!,
    memoryContent: document.getElementById('memory-content')!,

    // Toasts
    toasts: document.getElementById('toasts')!,
};

// =============================================================================
// Initialization
// =============================================================================

async function initialize(): Promise<void> {
    console.log('[App] Initializing Road Intelligence...');

    // Get app state
    const appState = await window.roadIntel.getAppState();
    state.isDryMode = appState.isDryMode;

    // Update mode indicator
    if (state.isDryMode) {
        elements.modeIndicator.textContent = 'Dry Mode';
        elements.modeIndicator.classList.add('active');
    }

    // Load conversations
    await loadConversations();

    // Setup event listeners
    setupEventListeners();

    // Setup IPC listeners
    setupIpcListeners();

    console.log('[App] Initialization complete');
}

// =============================================================================
// Event Listeners
// =============================================================================

function setupEventListeners(): void {
    // New conversation button
    elements.newConversationBtn.addEventListener('click', handleNewConversation);

    // Export all button
    elements.exportAllBtn.addEventListener('click', handleExportAll);

    // Input form
    elements.inputForm.addEventListener('submit', handleSubmit);

    // Message input - auto-resize and enable/disable send button
    elements.messageInput.addEventListener('input', handleInputChange);

    // Message input - keyboard shortcuts
    elements.messageInput.addEventListener('keydown', handleInputKeydown);

    // Memory button
    elements.memoryBtn.addEventListener('click', handleShowMemory);

    // Export button
    elements.exportBtn.addEventListener('click', handleExportCurrent);

    // Modal close buttons
    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => {
            elements.memoryModal.hidden = true;
        });
    });

    // Suggestion buttons
    document.querySelectorAll('.ri-suggestion').forEach(el => {
        el.addEventListener('click', (e) => {
            const query = (e.target as HTMLElement).dataset.query;
            if (query) {
                elements.messageInput.value = query;
                handleInputChange();
                elements.messageInput.focus();
            }
        });
    });
}

function setupIpcListeners(): void {
    // Claude messages
    window.roadIntel.onClaudeMessage((message) => {
        addMessageToView(message);
        state.isLoading = false;
        updateLoadingState();
    });

    // Conversations updated
    window.roadIntel.onConversationsUpdated((conversations) => {
        state.conversations = conversations;
        renderConversationList();
    });

    // Export complete
    window.roadIntel.onExportComplete((result) => {
        if (result.success) {
            showToast('Export complete', 'success');
        } else {
            showToast(`Export failed: ${result.error}`, 'error');
        }
    });

    // Menu events
    window.roadIntel.onMenuNewConversation(handleNewConversation);
    window.roadIntel.onMenuExportCurrent(handleExportCurrent);
    window.roadIntel.onMenuClearConversation(handleClearConversation);
    window.roadIntel.onMenuDeleteConversation(handleDeleteConversation);
    window.roadIntel.onMenuShowMemory(handleShowMemory);
}

// =============================================================================
// Event Handlers
// =============================================================================

async function handleSubmit(e: Event): Promise<void> {
    e.preventDefault();

    const content = elements.messageInput.value.trim();
    if (!content || state.isLoading) return;

    // Clear input
    elements.messageInput.value = '';
    handleInputChange();

    // Hide welcome message
    elements.welcomeMessage.hidden = true;

    // Add user message to view
    const userMessage: Message = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
    };
    addMessageToView(userMessage);

    // Set loading state
    state.isLoading = true;
    updateLoadingState();

    // Send to Claude
    const result = await window.roadIntel.sendMessage(
        content,
        state.currentConversation?.id
    );

    if (!result.success) {
        showToast(`Error: ${result.error}`, 'error');
        state.isLoading = false;
        updateLoadingState();
        return;
    }

    // Update current conversation ID if this was a new conversation
    if (result.conversationId && !state.currentConversation) {
        const loadResult = await window.roadIntel.loadConversation(result.conversationId);
        if (loadResult.success && loadResult.conversation) {
            state.currentConversation = loadResult.conversation;
            updateChatHeader();
        }
    }
}

function handleInputChange(): void {
    const hasContent = elements.messageInput.value.trim().length > 0;
    elements.sendBtn.disabled = !hasContent;

    // Auto-resize textarea
    elements.messageInput.style.height = 'auto';
    elements.messageInput.style.height = `${Math.min(elements.messageInput.scrollHeight, 200)}px`;
}

function handleInputKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        elements.inputForm.dispatchEvent(new Event('submit'));
    }
}

async function handleNewConversation(): Promise<void> {
    const result = await window.roadIntel.createConversation();
    if (result.success && result.conversation) {
        state.currentConversation = result.conversation;
        clearMessages();
        updateChatHeader();
        elements.welcomeMessage.hidden = false;
        elements.messageInput.focus();
    }
}

async function handleExportCurrent(): Promise<void> {
    if (!state.currentConversation) {
        showToast('No conversation to export', 'warning');
        return;
    }

    const result = await window.roadIntel.exportStatic(state.currentConversation.id);
    if (result.success) {
        showToast(`Exported to: ${result.path}`, 'success');
    } else {
        showToast(`Export failed: ${result.error}`, 'error');
    }
}

async function handleExportAll(): Promise<void> {
    const result = await window.roadIntel.exportStatic();
    if (result.success) {
        showToast(`Exported all to: ${result.path}`, 'success');
    } else {
        showToast(`Export failed: ${result.error}`, 'error');
    }
}

async function handleClearConversation(): Promise<void> {
    if (!state.currentConversation) return;

    if (confirm('Clear all messages in this conversation?')) {
        await window.roadIntel.clearConversation(state.currentConversation.id);
        state.currentConversation.messages = [];
        clearMessages();
        elements.welcomeMessage.hidden = false;
    }
}

async function handleDeleteConversation(): Promise<void> {
    if (!state.currentConversation) return;

    if (confirm('Delete this conversation? This cannot be undone.')) {
        await window.roadIntel.deleteConversation(state.currentConversation.id);
        state.currentConversation = null;
        clearMessages();
        elements.welcomeMessage.hidden = false;
        updateChatHeader();
    }
}

async function handleShowMemory(): Promise<void> {
    const memory = await window.roadIntel.getMemory();

    elements.memoryContent.innerHTML = `
        <div class="ri-memory-section">
            <h3>Summary</h3>
            <p>${escapeHtml(memory.summary) || 'No summary available'}</p>
        </div>
        <div class="ri-memory-section">
            <h3>Active Messages (${memory.messages.length})</h3>
            <ul class="ri-memory-messages">
                ${memory.messages.map(msg => `
                    <li class="ri-memory-message ri-memory-${msg.role}">
                        <strong>${msg.role}:</strong> ${escapeHtml(msg.content.slice(0, 100))}${msg.content.length > 100 ? '...' : ''}
                    </li>
                `).join('')}
            </ul>
        </div>
    `;

    elements.memoryModal.hidden = false;
}

async function handleConversationClick(id: string): Promise<void> {
    const result = await window.roadIntel.loadConversation(id);
    if (result.success && result.conversation) {
        state.currentConversation = result.conversation;
        renderConversationMessages();
        updateChatHeader();
        updateActiveConversation();
    }
}

// =============================================================================
// Rendering
// =============================================================================

async function loadConversations(): Promise<void> {
    const result = await window.roadIntel.listConversations();
    if (result.success && result.conversations) {
        state.conversations = result.conversations;
        renderConversationList();
    }
    elements.conversationsLoading.hidden = true;
}

function renderConversationList(): void {
    const list = state.conversations.map(conv => `
        <button
            class="ri-conversation-item ${state.currentConversation?.id === conv.id ? 'active' : ''}"
            data-conversation-id="${conv.id}"
        >
            <span class="ri-conversation-title">${escapeHtml(conv.title)}</span>
            <span class="ri-conversation-meta">${conv.messageCount} messages</span>
        </button>
    `).join('');

    elements.conversationList.innerHTML = list || '<p class="ri-empty">No conversations yet</p>';

    // Add click handlers
    elements.conversationList.querySelectorAll('.ri-conversation-item').forEach(el => {
        el.addEventListener('click', () => {
            const id = (el as HTMLElement).dataset.conversationId;
            if (id) handleConversationClick(id);
        });
    });
}

function updateActiveConversation(): void {
    elements.conversationList.querySelectorAll('.ri-conversation-item').forEach(el => {
        const id = (el as HTMLElement).dataset.conversationId;
        el.classList.toggle('active', id === state.currentConversation?.id);
    });
}

function renderConversationMessages(): void {
    clearMessages();

    if (!state.currentConversation || state.currentConversation.messages.length === 0) {
        elements.welcomeMessage.hidden = false;
        return;
    }

    elements.welcomeMessage.hidden = true;

    for (const message of state.currentConversation.messages) {
        addMessageToView(message);
    }
}

function addMessageToView(message: Message): void {
    const messageEl = document.createElement('div');
    messageEl.className = `ri-message ri-message-${message.role}`;
    messageEl.dataset.messageId = message.id;

    const content = message.html || `<p>${escapeHtml(message.content)}</p>`;

    messageEl.innerHTML = `
        <div class="ri-message-header">
            <span class="ri-message-role">${message.role === 'user' ? 'You' : 'Claude'}</span>
            <time class="ri-message-time">${formatTime(message.timestamp)}</time>
        </div>
        <div class="ri-message-content">${content}</div>
        ${renderArtifacts(message.artifacts)}
    `;

    elements.messages.appendChild(messageEl);
    scrollToBottom();
}

function renderArtifacts(artifacts?: Array<{ type: string; data: unknown }>): string {
    if (!artifacts || artifacts.length === 0) return '';

    return `
        <div class="ri-message-artifacts">
            ${artifacts.map(a => `
                <div class="ri-artifact" data-type="${a.type}">
                    <div class="ri-artifact-header">${a.type}</div>
                    <div class="ri-artifact-content">
                        <pre>${escapeHtml(JSON.stringify(a.data, null, 2))}</pre>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function clearMessages(): void {
    // Remove all message elements but keep the welcome message
    const messages = elements.messages.querySelectorAll('.ri-message, .ri-loading-indicator');
    messages.forEach(el => el.remove());
}

function updateChatHeader(): void {
    elements.chatTitle.textContent = state.currentConversation?.title || 'New Conversation';
}

function updateLoadingState(): void {
    // Remove existing loading indicator
    const existing = elements.messages.querySelector('.ri-loading-indicator');
    if (existing) existing.remove();

    if (state.isLoading) {
        const indicator = document.createElement('div');
        indicator.className = 'ri-loading-indicator';
        indicator.innerHTML = `
            <div class="ri-loading-dots">
                <span></span><span></span><span></span>
            </div>
            <span>Claude is thinking...</span>
        `;
        elements.messages.appendChild(indicator);
        scrollToBottom();
    }

    elements.sendBtn.disabled = state.isLoading;
    elements.messageInput.disabled = state.isLoading;
}

// =============================================================================
// Toast Notifications
// =============================================================================

function showToast(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
    const toast = document.createElement('div');
    toast.className = `ri-toast ri-toast-${type}`;
    toast.textContent = message;

    elements.toasts.appendChild(toast);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        toast.classList.add('ri-toast-fade');
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// =============================================================================
// Utility Functions
// =============================================================================

function escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatTime(isoString: string): string {
    const date = new Date(isoString);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function scrollToBottom(): void {
    elements.messages.scrollTop = elements.messages.scrollHeight;
}

// =============================================================================
// Start Application
// =============================================================================

document.addEventListener('DOMContentLoaded', initialize);
