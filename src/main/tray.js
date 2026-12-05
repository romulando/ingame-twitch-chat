import { Tray, Menu, app } from 'electron';
import { platform } from './platform';
let tray = null;
export function createTray(win) {
    if (tray)
        return; // Evita múltiplas bandejas em modo dev
    const trayImage = platform.getTrayIcon();
    tray = new Tray(trayImage);
    win?.webContents.send('toggle-show-window');
    // Reabrir pela bandeja também devolve o som cortado pelo modo foco
    const showWindow = () => {
        win.webContents.setAudioMuted(false);
        win.show();
    };
    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Esconder/aparecer',
            click: () => win?.webContents.send('toggle-show-window')
        },
        {
            label: 'Minimizar',
            click: () => win.minimize()
        },
        {
            label: 'Abrir janela',
            click: showWindow
        },
        {
            label: 'Sair',
            click: () => {
                tray?.destroy();
                app.quit();
            }
        }
    ]);
    tray.setToolTip('Seu App');
    tray.setContextMenu(contextMenu);
    tray.on('click', showWindow);
}
