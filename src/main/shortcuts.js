// src/electron/shortcuts.ts
import { globalShortcut } from 'electron';
export const registerShortcuts = (win) => {
    globalShortcut.register('control+alt+h', () => {
        win?.webContents.send('toggle-show-window');
    });
    // Modo foco: some com o chat inteiro e silencia o alerta
    globalShortcut.register('control+alt+a', () => {
        const hide = win.isVisible();
        win.webContents.setAudioMuted(hide);
        // showInactive para não tirar o foco do jogo
        hide ? win.hide() : win.showInactive();
        // Ao voltar, o chat mostra de novo as mensagens que já expiraram
        if (!hide)
            win.webContents.send('replay-messages');
    });
};
