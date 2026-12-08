const { createHash } = require('node:crypto')
const { constants, createReadStream } = require('node:fs')
const { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } = require('node:fs/promises')
const { basename, join } = require('node:path')

const storageName = '.omod-ac2'
const forgeName = /^datapc[a-z0-9_-]*\.forge$/i
const sha256 = /^[a-f0-9]{64}$/

async function statIfPresent(path) {
  try {
    return await lstat(path)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function fingerprint(path) {
  if (!(await statIfPresent(path))?.isFile()) return null
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

async function validateFolder(folder) {
  const entries = await readdir(folder, { withFileTypes: true })
  const valid = name => entries.some(entry => entry.isFile() && entry.name.toLowerCase() === name)
  if (!valid('assassinscreediigame.exe') || !valid('datapc.forge')) {
    throw new Error('Choose the Assassin’s Creed II folder containing AssassinsCreedIIGame.exe and DataPC.forge')
  }
}

async function recordRoot(folder) {
  const root = join(folder, storageName)
  const stat = await statIfPresent(root)
  if (stat && !stat.isDirectory()) throw new Error('Invalid OMOD backup directory')
  return stat ? root : null
}

async function inspect(folder, id) {
  if (!forgeName.test(id)) throw new Error('Invalid Assassin’s Creed II mod')
  const root = await recordRoot(folder)
  if (!root) throw new Error('OMOD backup folder is missing')
  const entry = join(root, id)
  if (!(await statIfPresent(entry))?.isDirectory()) throw new Error('Mod record is missing')
  const manifest = join(entry, 'hashes.json')
  if (!(await statIfPresent(manifest))?.isFile()) {
    return { enabled: false, conflicted: true }
  }
  let hashes
  try {
    hashes = JSON.parse(await readFile(manifest, 'utf8'))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  const { original, modded } = hashes ?? {}
  if (typeof original !== 'string' || typeof modded !== 'string' ||
      !sha256.test(original) || !sha256.test(modded)) {
    return { enabled: false, conflicted: true }
  }
  const current = await fingerprint(join(folder, id))
  return {
    original,
    modded,
    enabled: Boolean(modded && current === modded),
    conflicted: current !== original && current !== modded
  }
}

async function list(folder) {
  const root = await recordRoot(folder)
  if (!root) return []
  const entries = await readdir(root, { withFileTypes: true })
  const mods = []
  for (const { name } of entries.filter(entry => entry.isDirectory() && forgeName.test(entry.name))) {
    const { enabled, conflicted } = await inspect(folder, name)
    mods.push({ id: name, name, enabled, conflicted })
  }
  return mods
}

async function setEnabled(folder, id, enabled) {
  const { original, modded, enabled: active, conflicted } = await inspect(folder, id)
  if (conflicted) throw new Error('The game file changed outside OMOD. Its backups were kept.')
  if (active === enabled) return

  const root = join(folder, storageName)
  const target = join(folder, id)
  const staging = await mkdtemp(join(root, '.swap-'))
  const replacement = join(staging, 'replacement.forge')
  try {
    const backup = join(root, id, enabled ? 'modded.forge' : 'original.forge')
    if (!(await statIfPresent(backup))?.isFile()) throw new Error('Mod backup is missing')
    await copyFile(backup, replacement)
    if (await fingerprint(replacement) !== (enabled ? modded : original)) {
      throw new Error('Mod backup changed outside OMOD')
    }
    if (await fingerprint(target) !== (active ? modded : original)) {
      throw new Error('The game file changed before replacement')
    }
    await rename(replacement, target)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}

async function uninstall(folder, id) {
  await setEnabled(folder, id, false)

  const root = join(folder, storageName)
  const retired = await mkdtemp(join(root, '.uninstall-'))
  await rename(join(root, id), join(retired, 'record'))
  await rm(retired, { recursive: true, force: true })
}

async function install(folder, sources) {
  const results = []
  const entries = await readdir(folder, { withFileTypes: true })
  const targets = new Map(entries.filter(entry => entry.isFile() && forgeName.test(entry.name))
    .map(entry => [entry.name.toLowerCase(), entry.name]))
  const root = join(folder, storageName)

  for (const source of sources) {
    const name = basename(source)
    const id = targets.get(name.toLowerCase())
    let staging
    try {
      if (!id || !(await statIfPresent(source))?.isFile()) throw new Error('Unsupported mod file')
      await mkdir(root, { recursive: true })
      await recordRoot(folder)
      const record = join(root, id)
      if (await statIfPresent(record)) {
        results.push({ name, status: 'exists' })
        continue
      }

      staging = await mkdtemp(join(root, '.install-'))
      await copyFile(join(folder, id), join(staging, 'original.forge'), constants.COPYFILE_EXCL)
      await copyFile(source, join(staging, 'modded.forge'), constants.COPYFILE_EXCL)
      const [original, modded] = await Promise.all([
        fingerprint(join(staging, 'original.forge')),
        fingerprint(join(staging, 'modded.forge'))
      ])
      if (original === modded) throw new Error('This archive is identical to the current game file')
      await writeFile(join(staging, 'hashes.json'), JSON.stringify({ original, modded }), { flag: 'wx' })
      await rename(staging, record)
      staging = undefined
      await setEnabled(folder, id, true)
      results.push({ name, status: 'installed' })
    } catch (error) {
      results.push({ name, status: 'failed', reason: error.message })
    } finally {
      if (staging) await rm(staging, { recursive: true, force: true })
    }
  }
  return results
}

module.exports = { validateFolder, list, install, setEnabled, uninstall }
