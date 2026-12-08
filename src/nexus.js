async function requestNexus(query, variables, version) {
  const response = await fetch('https://api.nexusmods.com/v2/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Application-Name': 'OMOD',
      'Application-Version': version
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ query, variables })
  })

  if (!response.ok) throw new Error(`Nexus Mods returned HTTP ${response.status}`)

  return response.json()
}

async function getGame(id, version) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid game')

  const { data, errors } = await requestNexus(`
    query GameDetails($id: ID!) {
      game(id: $id) { id name genre modCount downloadCount }
    }
  `, { id: String(id) }, version)
  const game = data?.game
  if (errors?.length || game?.id !== id || typeof game.name !== 'string' ||
      !Number.isSafeInteger(game.modCount)) {
    throw new Error('Invalid game details response')
  }
  return game
}

module.exports = { getGame }
