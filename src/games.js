// Register a game only after its local manager is implemented and tested.
const games = new Map([
])

function listGames(offset, search) {
  if (!Number.isSafeInteger(offset) || offset < 0 ||
      typeof search !== 'string' || search.length > 100) {
    throw new Error('Invalid game catalog request')
  }
  const query = search.trim().toLowerCase()
  const matches = [...games].filter(([, game]) => game.name.toLowerCase().includes(query))
  return {
    games: matches.slice(offset, offset + 24).map(([id, { name }]) => ({ id, name })),
    total: matches.length
  }
}

function requireGame(id) {
  const game = games.get(id)
  if (!game) throw new Error('This game is not supported by OMOD')
  return game
}

module.exports = { listGames, requireGame }
