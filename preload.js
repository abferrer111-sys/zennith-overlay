const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('zennith', {
  onEdit: f => ipcRenderer.on('edit', (_, on) => f(on)),
  onReset: f => ipcRenderer.on('reset', () => f()),
  onZoom: f => ipcRenderer.on('zoom', (_, z) => f(z))
});
