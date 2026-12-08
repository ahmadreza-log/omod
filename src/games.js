const assassinsCreedII = require('./games/assassins-creed-ii')

const games = new Map([
  [1809, {
    name: "Assassin's Creed II",
    manager: assassinsCreedII,
    fileExtensions: ['forge'],
    installationHint: 'Close the game. Extract the mod and select its DataPC .forge files. Each file must match an archive already in the game folder.'
  }]
])

function listGames(offset, search) {
  if (!Number.isSafeInteger(offset) || offset < 0 ||
      typeof search !== 'string' || search.length > 100) {
    throw new Error('Invalid game catalog request')
  }
  const query = search.trim().toLowerCase()
  const matches = [...games].filter(([, game]) => game.name.toLowerCase().includes(query))
  return {
    games: matches.slice(offset, offset + 24).map(([id, { name, installationHint }]) =>
      ({ id, name, installationHint })),
    total: matches.length
  }
}

function requireGame(id) {
  const game = games.get(id)
  if (!game) throw new Error('This game is not supported by OMOD')
  return game
}

module.exports = { listGames, requireGame }
