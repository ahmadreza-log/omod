const assert = require('node:assert/strict')
const { test } = require('node:test')
const { getGame } = require('../src/nexus')

test('reads details for the requested Nexus game ID', async t => {
  const game = {
    id: 1704, name: 'Skyrim Special Edition', genre: 'RPG',
    modCount: 123, downloadCount: '10000'
  }
  const mock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ data: { game } })
  }))

  assert.deepEqual(await getGame(1704, '0.1.0'), game)
  assert.deepEqual(JSON.parse(mock.mock.calls[0].arguments[1].body).variables, { id: '1704' })
  await assert.rejects(getGame(1151, '0.1.0'), /Invalid game details response/)
  await assert.rejects(getGame(-1, '0.1.0'), /Invalid game/)
  assert.equal(mock.mock.callCount(), 2)
})
