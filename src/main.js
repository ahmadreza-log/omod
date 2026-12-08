const { app, BrowserWindow, dialog, ipcMain } = require('electron')
const { basename, join } = require('node:path')
const { listGames, requireGame } = require('./games')
const { getGame } = require('./nexus')

app.whenReady().then(() => {
  const window = new BrowserWindow({
    width: 940,
    height: 760,
    minWidth: 480,
    minHeight: 550,
    backgroundColor: '#141414',
    icon: join(__dirname, 'omod-logo.png'),
    frame: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  window.removeMenu()

  window.webContents.on('will-navigate', event => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  let gameFolder
  let gameId = null
  let sources = []
  let gameOperation = false

  if (!app.isPackaged) {
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || input.key.toLowerCase() !== 'r' ||
          !input.control || input.alt || input.meta || input.shift) return

      event.preventDefault()
      if (gameOperation || input.isAutoRepeat) return

      gameFolder = undefined
      gameId = null
      sources = []
      window.webContents.reloadIgnoringCache()
    })
  }

  function handle(channel, action) {
    ipcMain.handle(channel, (event, ...args) => {
      if (event.senderFrame !== window.webContents.mainFrame) {
        throw new Error('Invalid sender')
      }
      return action(...args)
    })
  }

  handle('window:minimize', () => window.minimize())
  handle('window:toggle-maximize', () => {
    if (window.isMaximized()) {
      window.unmaximize()
    } else {
      window.maximize()
    }
  })
  handle('window:close', () => window.close())

  handle('games:list', listGames)
  handle('nexus:game', id => {
    requireGame(id)
    return getGame(id, app.getVersion())
  })

  async function runGameOperation(action) {
    if (gameOperation) throw new Error('A game operation is already in progress')
    gameOperation = true
    try {
      return await action()
    } finally {
      gameOperation = false
    }
  }

  function selectedManager(id) {
    if (!gameFolder || gameId !== id) throw new Error('Choose a game folder first')
    return requireGame(id).manager
  }

  handle('mods:game', id => runGameOperation(async () => {
    const { manager } = requireGame(id)
    const choice = await dialog.showOpenDialog(window, {
      title: 'Choose the game installation folder',
      defaultPath: id === gameId ? gameFolder : undefined,
      properties: ['openDirectory']
    })
    if (choice.canceled) return null

    const selected = choice.filePaths[0]
    await manager.validateFolder(selected)
    const mods = await manager.list(selected)
    const changed = selected !== gameFolder || id !== gameId
    if (changed) sources = []
    gameFolder = selected
    gameId = id
    return { folder: gameFolder, changed, mods }
  }))

  handle('mods:files', id => runGameOperation(async () => {
    selectedManager(id)
    const { fileExtensions } = requireGame(id)
    const choice = await dialog.showOpenDialog(window, {
      title: 'Choose mod files',
      filters: fileExtensions ? [{ name: 'Supported mod files', extensions: fileExtensions }] : undefined,
      properties: ['openFile', 'multiSelections']
    })
    if (!choice.canceled) sources = choice.filePaths
    return sources.map(file => basename(file))
  }))

  handle('mods:install', id => runGameOperation(async () => {
    const manager = selectedManager(id)
    if (!sources.length) throw new Error('Choose mod files first')
    await manager.validateFolder(gameFolder)
    return manager.install(gameFolder, sources)
  }))

  handle('mods:list', id => runGameOperation(() => selectedManager(id).list(gameFolder)))

  handle('mods:set-enabled', (id, modId, enabled) => runGameOperation(async () => {
    const manager = selectedManager(id)
    if (typeof modId !== 'string' || typeof enabled !== 'boolean') throw new Error('Invalid mod')
    await manager.validateFolder(gameFolder)
    await manager.setEnabled(gameFolder, modId, enabled)
  }))

  handle('mods:uninstall', (id, modId) => runGameOperation(async () => {
    const manager = selectedManager(id)
    if (typeof modId !== 'string') throw new Error('Invalid mod')
    await manager.validateFolder(gameFolder)
    await manager.uninstall(gameFolder, modId)
  }))

  window.loadFile(join(__dirname, '..', 'index.html'))
})

app.on('window-all-closed', () => app.quit())
