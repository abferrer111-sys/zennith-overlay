// Overlay transparente encima de iRacing (sin OBS). Ejecutar: npm start   (o npm run demo)
const { app, BrowserWindow, screen, globalShortcut } = require('electron');
const path = require('path');
const demo = process.argv.includes('--demo');
if (!demo) { try { require('./relay.js'); } catch (e) { console.error('Relay no pudo arrancar:', e.message); } }

app.whenReady().then(() => {
  const d = screen.getPrimaryDisplay().bounds;      // monitor principal (donde corre iRacing)
  const win = new BrowserWindow({
    x: d.x, y: d.y, width: d.width, height: d.height,
    transparent: true, frame: false, resizable: false, hasShadow: false,
    skipTaskbar: true, focusable: false, alwaysOnTop: true,
    webPreferences: { backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') }
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true);                    // el ratón atraviesa el overlay
  win.loadFile('overlay.html', { query: demo ? { demo: '1' } : {} });
  // El diseño es 1920x1080: se escala si tu pantalla es distinta
  win.webContents.on('did-finish-load', () =>
    { win.webContents.setZoomFactor(d.width / 1920); win.webContents.send('zoom', d.width / 1920); });
  globalShortcut.register('Control+Shift+Z', () => win.isVisible() ? win.hide() : win.showInactive());
  let edit = false;
  globalShortcut.register('Control+Shift+E', () => {   // modo edición: mover widgets con el ratón
    edit = !edit;
    win.setFocusable(edit); win.setIgnoreMouseEvents(!edit);
    win.webContents.send('edit', edit);
  });
  globalShortcut.register('Control+Shift+R', () => win.webContents.send('reset'));  // restablecer posiciones
  globalShortcut.register('Control+Shift+Q', () => app.quit());
});
app.on('window-all-closed', () => app.quit());
