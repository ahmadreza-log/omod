const { constants } = require('node:fs')
const { copyFile } = require('node:fs/promises')
const { basename, join } = require('node:path')

async function installFiles(sources, destination) {
  const results = []
  for (const source of sources) {
    const name = basename(source)
    try {
      await copyFile(source, join(destination, name), constants.COPYFILE_EXCL)
      results.push({ name, status: 'installed' })
    } catch (error) {
      results.push({ name, status: error.code === 'EEXIST' ? 'exists' : 'failed' })
    }
  }
  return results
}

module.exports = { installFiles }
