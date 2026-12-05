// src/electron/shortcuts.ts
import { globalShortcut } from 'electron';
export const registerShortcuts = (win) => {
    globalShortcut.register('control+alt+a', () => {
        win?.webContents.send('toggle-show-window');
    });
    // Modo foco: some com o chat inteiro e silencia o alerta
    globalShortcut.register('control+alt+h', () => {
        const hide = win.isVisible();
        win.webContents.setAudioMuted(hide);
        // showInactive para não tirar o foco do jogo
        hide ? win.hide() : win.showInactive();
    });
};
