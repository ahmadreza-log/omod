const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('windowControls', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  close: () => ipcRenderer.invoke('window:close')
})

contextBridge.exposeInMainWorld('mods', {
  listGames: (offset, search) => ipcRenderer.invoke('games:list', offset, search),
  getGame: id => ipcRenderer.invoke('nexus:game', id),
  chooseGame: id => ipcRenderer.invoke('mods:game', id),
  chooseFiles: id => ipcRenderer.invoke('mods:files', id),
  install: id => ipcRenderer.invoke('mods:install', id),
  listInstalled: id => ipcRenderer.invoke('mods:list', id),
  setEnabled: (id, modId, enabled) => ipcRenderer.invoke('mods:set-enabled', id, modId, enabled),
  uninstall: (id, modId) => ipcRenderer.invoke('mods:uninstall', id, modId)
})
