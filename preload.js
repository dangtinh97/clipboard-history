const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getHistory: () => ipcRenderer.invoke('get-history'),

  copy: (text) => ipcRenderer.send('copy-item', text),

  showContextMenu: (text) => ipcRenderer.send('show-context-menu', text),

  // ================== SỬA Ở ĐÂY ==================
  onUpdate: (callback) => {
    ipcRenderer.on('clipboard:update', (_, data) => callback(data));
  },

  onTranslateLoading: (callback) => {
    ipcRenderer.on('translate-loading', (_, text) => callback(text));
  },

  onTranslateResult: (callback) => {
    ipcRenderer.on('translate-result', (_, data) => callback(data));
  },

  // Tùy chọn: hàm dọn dẹp listener (tránh leak)
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('clipboard:update');
    ipcRenderer.removeAllListeners('translate-loading');
    ipcRenderer.removeAllListeners('translate-result');
  }
});