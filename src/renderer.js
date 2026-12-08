const filesButton = document.querySelector('#files')
const installButton = document.querySelector('#install')
const selection = document.querySelector('#selection')
const status = document.querySelector('#status')
const results = document.querySelector('#results')
const gameFeedback = document.querySelector('#game-feedback')
const main = document.querySelector('main')
const gamesView = document.querySelector('#games-view')
const detailsView = document.querySelector('#game-details-view')
const installFields = document.querySelector('#install-fields')
const gameFolderLabel = document.querySelector('#game-folder')
const chooseGameButton = document.querySelector('#game-choose-folder')
const installedMods = document.querySelector('#installed-mods')
const installedModsEmpty = document.querySelector('#installed-mods-empty')
let catalogReturn
let detailRequest = 0
let openGameId
let configuredGame

for (const button of document.querySelectorAll('[data-jump]')) {
  button.onclick = () => {
    const target = document.getElementById(button.dataset.jump)
    target.scrollIntoView({ block: 'center' })
    target.focus({ preventScroll: true })
  }
}

document.querySelector('#window-minimize').onclick = () => window.windowControls.minimize()
document.querySelector('#window-maximize').onclick = () => window.windowControls.toggleMaximize()
document.querySelector('#window-close').onclick = () => window.windowControls.close()

let files = []
let nextCatalogOffset = 0
let catalogSearch = ''
let catalogRequest = 0
let searchTimer
let busy = false

const cards = document.querySelector('#game-cards')
const cardTemplate = document.querySelector('#game-card-template')
const catalogStatus = document.querySelector('#catalog-status')
const retry = document.querySelector('#catalog-retry')
const more = document.querySelector('#catalog-more')
const searchForm = document.querySelector('#game-search')
const searchInput = document.querySelector('#game-query')

function createGameCard(game) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true)
  const image = card.querySelector('img')
  setGameCover(image, game.id)
  card.querySelector('.game-name').textContent = game.name
  card.querySelector('button').onclick = event => {
    catalogReturn = { scrollTop: main.scrollTop, button: event.currentTarget }
    gamesView.hidden = true
    detailsView.hidden = false
    main.scrollTop = 0
    gameFeedback.textContent = ''
    openGameId = game.id
    document.querySelector('#mod-installation-hint').textContent = game.installationHint ?? ''
    updateGameInstaller()
    chooseGameButton.onclick = () => chooseGame(game)
    loadGameDetails(game)
    document.querySelector('#game-details-title').focus({ preventScroll: true })
  }
  return card
}

function setGameCover(image, id) {
  image.hidden = false
  image.onerror = () => { image.hidden = true }
  image.src = `https://images.nexusmods.com/images/games/v2/${id}/tile.jpg`
}

function returnToCatalog() {
  detailRequest++
  detailsView.hidden = true
  openGameId = undefined
  gamesView.hidden = false
  main.scrollTop = catalogReturn.scrollTop
  catalogReturn.button.focus({ preventScroll: true })
}

function updateGameInstaller() {
  if (openGameId === undefined) return
  const ready = configuredGame?.id === openGameId
  gameFolderLabel.textContent = ready ? configuredGame.folder : 'No game folder selected.'
  installFields.hidden = !ready
  installFields.disabled = !ready || busy
  if (ready) showInstalledMods()
}

function showInstalledMods() {
  const { id, mods: entries } = configuredGame
  installedMods.replaceChildren(...entries.map(mod => {
    const item = document.createElement('li')
    const name = document.createElement('span')
    name.textContent = mod.name
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = mod.conflicted ? 'File changed' : mod.enabled ? 'Disable' : 'Enable'
    button.disabled = Boolean(mod.conflicted)
    button.setAttribute('aria-label', `${button.textContent} ${mod.name}`)
    button.onclick = () => run(async () => {
      await window.mods.setEnabled(id, mod.id, !mod.enabled)
      status.textContent = mod.enabled ? 'Mod disabled.' : 'Mod enabled.'
      await refreshInstalledMods(id)
    })
    const uninstall = document.createElement('button')
    uninstall.type = 'button'
    uninstall.textContent = 'Uninstall'
    uninstall.disabled = Boolean(mod.conflicted)
    uninstall.setAttribute('aria-label', `Uninstall ${mod.name} and restore the original file`)
    uninstall.onclick = () => run(async () => {
      await window.mods.uninstall(id, mod.id)
      status.textContent = 'Mod uninstalled. Original game file restored.'
      await refreshInstalledMods(id)
    })
    const actions = document.createElement('div')
    actions.className = 'mod-actions'
    actions.append(button, uninstall)
    item.append(name, actions)
    return item
  }))
  installedMods.hidden = entries.length === 0
  installedModsEmpty.hidden = entries.length > 0
}

async function refreshInstalledMods(id) {
  try {
    configuredGame.mods = await window.mods.listInstalled(id)
    if (openGameId === id) showInstalledMods()
  } catch {
    status.textContent += ' Could not refresh the installed mods list.'
  }
}

document.querySelector('#game-back').onclick = returnToCatalog

async function loadGameDetails(game) {
  const request = ++detailRequest
  const title = document.querySelector('#game-details-title')
  const message = document.querySelector('#game-details-status')
  const details = document.querySelector('#game-details-stats')
  const retryDetails = document.querySelector('#game-details-retry')

  title.textContent = game.name
  setGameCover(document.querySelector('#game-details-cover'), game.id)
  details.hidden = retryDetails.hidden = true
  message.textContent = 'Loading game details…'

  try {
    const data = await window.mods.getGame(game.id)
    if (request !== detailRequest) return

    title.textContent = data.name
    document.querySelector('#game-genre').textContent = data.genre || 'Unavailable'
    document.querySelector('#game-mod-count').textContent = data.modCount.toLocaleString('en')
    const downloads = data.downloadCount == null ? NaN : Number(data.downloadCount)
    document.querySelector('#game-download-count').textContent = Number.isFinite(downloads)
      ? downloads.toLocaleString('en')
      : 'Unavailable'
    message.textContent = ''
    details.hidden = false
  } catch {
    if (request !== detailRequest) return
    message.textContent = 'Could not load game details from Nexus Mods.'
    retryDetails.hidden = false
    retryDetails.onclick = () => loadGameDetails(game)
  }
}

async function loadCatalog(offset, search) {
  const request = ++catalogRequest
  const append = offset > 0
  retry.hidden = true
  more.disabled = true
  more.textContent = 'Loading…'
  if (!append) {
    catalogSearch = search
    nextCatalogOffset = 0
    more.hidden = true
    catalogStatus.textContent = 'Loading games…'
    cards.replaceChildren()
  }

  try {
    const { games, total } = await window.mods.listGames(offset, search)
    if (request !== catalogRequest) return
    cards.append(...games.map(createGameCard))
    nextCatalogOffset = offset + games.length
    catalogStatus.textContent = total === 0
      ? search ? 'No supported games match your search.' : 'No games have been added to OMOD yet.'
      : `Showing ${nextCatalogOffset.toLocaleString('en')} of ${total.toLocaleString('en')} ${total === 1 ? 'game' : 'games'}`
    more.hidden = games.length === 0 || nextCatalogOffset >= total
    more.textContent = 'Load More'
  } catch {
    if (request !== catalogRequest) return
    if (append) {
      more.textContent = 'Retry loading more'
    } else {
      catalogStatus.textContent = 'Could not load the OMOD game catalog.'
      retry.hidden = false
    }
  } finally {
    if (request === catalogRequest) more.disabled = false
  }
}

function showList(list, entries) {
  list.replaceChildren(...entries.map(entry => {
    const item = document.createElement('li')
    item.dir = 'auto'
    item.textContent = entry
    return item
  }))
  list.hidden = entries.length === 0
}

async function run(action, feedback = status) {
  if (busy) return
  busy = true
  chooseGameButton.disabled = true
  installFields.disabled = true
  filesButton.disabled = installButton.disabled = true
  status.textContent = ''
  showList(results, [])
  try {
    await action()
  } catch {
    feedback.textContent = 'Something went wrong. Please try again.'
  } finally {
    busy = false
    chooseGameButton.disabled = false
    filesButton.disabled = false
    installButton.disabled = !configuredGame || files.length === 0
    updateGameInstaller()
  }
}

function chooseGame(game) {
  return run(async () => {
    const selected = await window.mods.chooseGame(game.id)
    if (!selected) return

    configuredGame = { id: game.id, folder: selected.folder, mods: selected.mods }
    if (selected.changed) {
      files = []
      showList(selection, files)
    }
    gameFeedback.textContent = ''
  }, gameFeedback)
}

more.onclick = () => loadCatalog(nextCatalogOffset, catalogSearch)
retry.onclick = () => loadCatalog(0, catalogSearch)
searchInput.oninput = () => {
  clearTimeout(searchTimer)
  catalogRequest++
  retry.hidden = more.hidden = true
  searchTimer = setTimeout(() => loadCatalog(0, searchInput.value.trim()), 300)
}
searchForm.onsubmit = event => {
  event.preventDefault()
  clearTimeout(searchTimer)
  loadCatalog(0, searchInput.value.trim())
}
loadCatalog(0, '')

filesButton.onclick = () => run(async () => {
  files = await window.mods.chooseFiles(openGameId)
  showList(selection, files)
})

installButton.onclick = () => run(async () => {
  const id = openGameId
  status.textContent = 'Installing mods…'
  const report = await window.mods.install(id)
  const installedFiles = report.filter(item => item.status === 'installed').map(item => item.name)
  const labels = {
    installed: 'Installed',
    exists: 'Skipped (file already exists)',
    failed: 'Installation failed'
  }
  showList(results, report.map(item => `${labels[item.status]} — ${item.name}${item.reason ? `: ${item.reason}` : ''}`))
  const installed = installedFiles.length
  status.textContent = `Installed ${installed.toLocaleString('en')} of ${report.length.toLocaleString('en')} ${report.length === 1 ? 'file' : 'files'}.`
  await refreshInstalledMods(id)
})
