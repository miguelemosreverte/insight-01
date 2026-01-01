/**
 * Road Intelligence Platform - Electron Main Process
 * Application entry point with window management and CLI argument parsing
 */

import { app, BrowserWindow, Menu, MenuItemConstructorOptions } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { setupIpcHandlers } from './ipc.js';
import { ConversationStorage } from './storage.js';
import { StaticExporter } from './exporter.js';

// ES Module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =============================================================================
// CLI Arguments
// =============================================================================

interface AppFlags {
    dry: boolean;
    export: boolean;
    chatId?: string;
}

function parseCliArgs(): AppFlags {
    const args = process.argv.slice(2);
    const flags: AppFlags = {
        dry: false,
        export: false,
    };

    for (const arg of args) {
        if (arg === '--dry') {
            flags.dry = true;
        } else if (arg === '--export') {
            flags.export = true;
        } else if (arg.startsWith('--chat=')) {
            flags.chatId = arg.slice(7);
        }
    }

    return flags;
}

// =============================================================================
// Application State
// =============================================================================

let mainWindow: BrowserWindow | null = null;
let storage: ConversationStorage;
let exporter: StaticExporter;
const appFlags = parseCliArgs();

// =============================================================================
// Window Management
// =============================================================================

function createWindow(): BrowserWindow {
    const preloadPath = path.join(__dirname, '../preload/index.js');

    const window = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 800,
        minHeight: 600,
        title: 'Road Intelligence',
        backgroundColor: '#1a1a2e',
        webPreferences: {
            preload: preloadPath,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });

    // Load the renderer HTML (from src since it's not compiled)
    const rendererPath = path.join(__dirname, '../../src/renderer/index.html');
    window.loadFile(rendererPath);

    // Open DevTools in development
    if (process.env.NODE_ENV === 'development') {
        window.webContents.openDevTools();
    }

    window.on('closed', () => {
        mainWindow = null;
    });

    return window;
}

// =============================================================================
// Application Menu
// =============================================================================

function createAppMenu(): Menu {
    const isMac = process.platform === 'darwin';

    const template: MenuItemConstructorOptions[] = [
        // App menu (macOS only)
        ...(isMac ? [{
            label: app.name,
            submenu: [
                { role: 'about' as const },
                { type: 'separator' as const },
                { role: 'services' as const },
                { type: 'separator' as const },
                { role: 'hide' as const },
                { role: 'hideOthers' as const },
                { role: 'unhide' as const },
                { type: 'separator' as const },
                { role: 'quit' as const },
            ],
        }] : []),

        // File menu
        {
            label: 'File',
            submenu: [
                {
                    label: 'New Conversation',
                    accelerator: 'CmdOrCtrl+N',
                    click: () => {
                        mainWindow?.webContents.send('menu:new-conversation');
                    },
                },
                { type: 'separator' },
                {
                    label: 'Export Current Chat...',
                    accelerator: 'CmdOrCtrl+E',
                    click: async () => {
                        mainWindow?.webContents.send('menu:export-current');
                    },
                },
                {
                    label: 'Export All Chats...',
                    accelerator: 'CmdOrCtrl+Shift+E',
                    click: async () => {
                        try {
                            await exporter.exportAll();
                            mainWindow?.webContents.send('export:complete', { success: true });
                        } catch (error) {
                            const message = error instanceof Error ? error.message : 'Unknown error';
                            mainWindow?.webContents.send('export:complete', { success: false, error: message });
                        }
                    },
                },
                { type: 'separator' },
                isMac ? { role: 'close' as const } : { role: 'quit' as const },
            ],
        },

        // Edit menu
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' as const },
                { role: 'redo' as const },
                { type: 'separator' as const },
                { role: 'cut' as const },
                { role: 'copy' as const },
                { role: 'paste' as const },
                ...(isMac ? [
                    { role: 'pasteAndMatchStyle' as const },
                    { role: 'delete' as const },
                    { role: 'selectAll' as const },
                ] : [
                    { role: 'delete' as const },
                    { type: 'separator' as const },
                    { role: 'selectAll' as const },
                ]),
            ],
        },

        // View menu
        {
            label: 'View',
            submenu: [
                { role: 'reload' as const },
                { role: 'forceReload' as const },
                { role: 'toggleDevTools' as const },
                { type: 'separator' as const },
                { role: 'resetZoom' as const },
                { role: 'zoomIn' as const },
                { role: 'zoomOut' as const },
                { type: 'separator' as const },
                { role: 'togglefullscreen' as const },
            ],
        },

        // Conversation menu
        {
            label: 'Conversation',
            submenu: [
                {
                    label: 'Clear Current',
                    accelerator: 'CmdOrCtrl+K',
                    click: () => {
                        mainWindow?.webContents.send('menu:clear-conversation');
                    },
                },
                {
                    label: 'Delete Current',
                    accelerator: 'CmdOrCtrl+Shift+Delete',
                    click: () => {
                        mainWindow?.webContents.send('menu:delete-conversation');
                    },
                },
                { type: 'separator' },
                {
                    label: 'Show Memory State',
                    click: () => {
                        mainWindow?.webContents.send('menu:show-memory');
                    },
                },
            ],
        },

        // Window menu
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' as const },
                { role: 'zoom' as const },
                ...(isMac ? [
                    { type: 'separator' as const },
                    { role: 'front' as const },
                ] : [
                    { role: 'close' as const },
                ]),
            ],
        },

        // Help menu
        {
            role: 'help' as const,
            submenu: [
                {
                    label: 'Road Intelligence Documentation',
                    click: async () => {
                        const { shell } = await import('electron');
                        await shell.openExternal('https://github.com/road-intel/platform');
                    },
                },
            ],
        },
    ];

    return Menu.buildFromTemplate(template);
}

// =============================================================================
// Application Lifecycle
// =============================================================================

async function initializeApp(): Promise<void> {
    // Initialize storage
    storage = new ConversationStorage(appFlags.dry);
    await storage.initialize();

    // Initialize exporter
    exporter = new StaticExporter(storage, appFlags.dry);

    // Handle export-only mode
    if (appFlags.export) {
        console.log('Running in export mode...');
        try {
            if (appFlags.chatId) {
                await exporter.exportConversation(appFlags.chatId);
                console.log(`Exported conversation: ${appFlags.chatId}`);
            } else {
                await exporter.exportAll();
                console.log('Exported all conversations');
            }
        } catch (error) {
            console.error('Export failed:', error);
            process.exit(1);
        }
        app.quit();
        return;
    }

    // Create main window
    mainWindow = createWindow();

    // Setup menu
    const menu = createAppMenu();
    Menu.setApplicationMenu(menu);

    // Setup IPC handlers
    setupIpcHandlers(storage, exporter, appFlags.dry);

    // Log mode
    if (appFlags.dry) {
        console.log('Running in dry mode - no disk writes will occur');
    }
}

// App ready
app.whenReady().then(initializeApp);

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Re-create window on macOS when dock icon clicked
app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow();
    }
});

// Handle second instance (single instance lock)
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) {
                mainWindow.restore();
            }
            mainWindow.focus();
        }
    });
}

// Export for testing
export { createWindow, parseCliArgs };
export type { AppFlags };
