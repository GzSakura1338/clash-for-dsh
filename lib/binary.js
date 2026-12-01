/**
 * mihomo kernel binary acquisition (DESIGN §7).
 *
 * Flow: resolve the expected sha256 (pin table or GitHub per-asset digest) ->
 * stream-download the `.gz` asset to `<target>.part` while hashing it ->
 * compare the sha256 of the *gz archive* (GitHub `digest` and the DESIGN
 * appendix B pin are archive digests) -> stream-gunzip to a same-directory temp
 * -> chmod 0755 -> atomic rename -> `access(X_OK)` sanity check.
 *
 * Any failure removes every temp file (and a just-renamed target when the mount
 * is noexec) and throws a ClashProxyError. This container's /tmp is noexec, so
 * the default destination under `$DSH_HOME/cache` is what keeps the kernel
 * runnable.
 */
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'
import { access, chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ClashProxyError, errorDetail, errorMessage, redactUrl } from './errors.js'
import { dataPaths } from './config.js'

const RELEASE_BASE = 'https://github.com/MetaCubeX/mihomo/releases/download'
const API_BASE = 'https://api.github.com/repos/MetaCubeX/mihomo/releases'
const API_TIMEOUT_MS = 20000
const DOWNLOAD_TIMEOUT_MS = 180000
const SHA256_HEX_RE = /^[0-9a-fA-F]{64}$/

/** Known-good digests of the `.gz` assets (DESIGN appendix B). Keys are `vX.Y.Z`. */
export const PINNED_SHA256 = Object.freeze({
  'v1.19.34': Object.freeze({
    'linux-arm64': 'daaf78a6240a282cdfd75bcbf98fe321f6bd52765cc29e79f344191198f0b50f',
  }),
})

const ARCH_MAP = Object.freeze({
  aarch64: 'linux-arm64',
  arm64: 'linux-arm64',
  x86_64: 'linux-amd64',
  amd64: 'linux-amd64',
})

/**
 * GitHub asset arch token for `process.arch`.
 * @param {string} [arch] process.arch style value.
 * @returns {string} e.g. `linux-arm64`
 */
export function platformArch(arch = process.arch) {
  const mapped = ARCH_MAP[String(arch).toLowerCase()]
  if (!mapped) throw new ClashProxyError('E_BINARY_UNSUPPORTED', `unsupported arch: ${arch} (only aarch64/x86_64 builds exist)`)
  return mapped
}

/**
 * Normalize a configured version string (`latest` stays `latest`).
 * @param {string} version
 * @returns {string}
 */
export function normalizeVersion(version) {
  const v = typeof version === 'string' ? version.trim() : ''
  if (!v) return 'latest'
  if (/^latest$/i.test(v)) return 'latest'
  if (/^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(v)) return v.startsWith('v') ? v : `v${v}`
  throw new ClashProxyError('E_BINARY_VERSION', `invalid mihomo version: ${v}`)
}

/**
 * @param {string} version pinned version (`vX.Y.Z`).
 * @param {string} [arch] process.arch style value.
 * @returns {string} asset name, e.g. `mihomo-linux-arm64-v1.19.34.gz`
 */
export function binaryAssetName(version, arch = process.arch) {
  const v = normalizeVersion(version)
  const a = platformArch(arch)
  return `mihomo-linux-${a.replace(/^linux-/, '')}-${v}.gz`
}

/**
 * @returns {string} download URL for the asset.
 */
export function binaryDownloadUrl(version, arch = process.arch) {
  const v = normalizeVersion(version)
  return `${RELEASE_BASE}/${v}/${binaryAssetName(v, arch)}`
}

/** @returns {string} absolute path of an installed binary for a version. */
export function binaryPathFor(version) {
  const v = normalizeVersion(version)
  return path.join(dataPaths().cacheDir, 'mihomo', v, 'mihomo')
}

async function isExecutable(filePath) {
  try {
    await access(filePath, 0x1 /* X_OK */)
    return true
  } catch {
    return false
  }
}

/**
 * @param {string} version
 * @returns {Promise<string | undefined>} installed + executable binary path.
 */
export async function findUsableBinary(version) {
  try {
    const filePath = binaryPathFor(version)
    return (await isExecutable(filePath)) ? filePath : undefined
  } catch {
    return undefined
  }
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * JSON GET with timeout; raises readable errors, retries transient failures once
 * for the rate-limited GitHub API.
 */
async function fetchJson(url, { retry = 1 } = {}) {
  let lastErr
  for (let attempt = 0; attempt <= retry; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/vnd.github+json', 'user-agent': 'dsh-clash-proxy' },
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      })
      if (res.status === 403 || res.status === 429) {
        throw new ClashProxyError('E_BINARY_HTTP', `GitHub API rate limited or forbidden (${res.status}) for ${url}`)
      }
      if (!res.ok) throw new ClashProxyError('E_BINARY_HTTP', `GitHub API HTTP ${res.status} for ${url}`)
      return await res.json()
    } catch (err) {
      lastErr = err
      if (attempt < retry) await sleep(300)
    }
  }
  if (lastErr instanceof ClashProxyError) throw lastErr
  throw new ClashProxyError('E_BINARY_HTTP', `request to ${redactUrl(url)} failed: ${errorDetail(lastErr)}`, lastErr)
}

/** @returns {Promise<string>} newest release tag, e.g. `v1.19.34`. */
export async function resolveLatestVersion() {
  const json = await fetchJson(`${API_BASE}/latest`)
  if (!json || typeof json.tag_name !== 'string' || !json.tag_name) {
    throw new ClashProxyError('E_BINARY_HTTP', 'GitHub latest release response has no tag_name')
  }
  return json.tag_name
}

/**
 * Expected digest for one asset: pinned table first, else GitHub per-asset `digest`.
 * @returns {Promise<string>} lowercase hex sha256 of the `.gz` archive.
 */
export async function lookupExpectedSha256(version, arch = process.arch) {
  const v = normalizeVersion(version)
  if (v === 'latest') throw new ClashProxyError('E_BINARY_VERSION', 'lookupExpectedSha256 needs a concrete version')
  const pinned = PINNED_SHA256[v]?.[platformArch(arch)]
  if (pinned) return pinned
  const json = await fetchJson(`${API_BASE}/tags/${v}`)
  const asset = binaryAssetName(v, arch)
  const entry = Array.isArray(json?.assets) ? json.assets.find((a) => a && a.name === asset) : undefined
  if (!entry) throw new ClashProxyError('E_BINARY_HTTP', `release ${v} has no asset ${asset}`)
  const digest = typeof entry.digest === 'string' ? entry.digest.trim().toLowerCase() : ''
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new ClashProxyError('E_BINARY_DIGEST', `release ${v} asset ${asset} carries no sha256 digest; pin it instead`)
  }
  return digest.slice('sha256:'.length)
}

/**
 * Streaming sha256 check of an existing file.
 * @param {string} filePath
 * @param {string} expectedSha256 lowercase/uppercase hex.
 * @returns {Promise<boolean>} `false` for a malformed expected digest; IO errors throw.
 */
export async function verifySha256(filePath, expectedSha256) {
  if (typeof expectedSha256 !== 'string' || !SHA256_HEX_RE.test(expectedSha256.trim())) return false
  const hash = createHash('sha256')
  try {
    for await (const chunk of createReadStream(filePath)) hash.update(chunk)
  } catch (err) {
    throw new ClashProxyError('E_BINARY_CHECKSUM', `could not hash ${filePath}: ${errorMessage(err)}`, err)
  }
  return hash.digest('hex') === expectedSha256.trim().toLowerCase()
}

function isZlibError(err) {
  const code = err && typeof err === 'object' && typeof err.code === 'string' ? err.code : ''
  return code.startsWith('Z_') || code.startsWith('ERR_ZLIB_')
}

/**
 * Download + decompress + verify + install one asset.
 * @param {{
 *   version: string,
 *   destPath?: string,
 *   expectedSha256?: string,
 *   arch?: string,
 *   log?: (msg: string) => void,
 *   url?: string,
 * }} options
 * `expectedSha256` may be omitted; it is then looked up from the pin table /
 * GitHub API. `url` overrides the download URL (offline tests only).
 * @returns {Promise<string>} installed path.
 */
export async function downloadBinary({ version, destPath, expectedSha256, arch = process.arch, log, url } = {}) {
  const v = normalizeVersion(version)
  if (v === 'latest') throw new ClashProxyError('E_BINARY_VERSION', 'downloadBinary needs a concrete version')
  const asset = binaryAssetName(v, arch)
  const downloadUrl = typeof url === 'string' && url ? url : binaryDownloadUrl(v, arch)
  const target = path.resolve(destPath || binaryPathFor(v))
  const dir = path.dirname(target)
  const stamp = `${process.pid}-${Date.now()}`
  const partPath = `${target}.part-${stamp}`
  const tmpPath = `${target}.tmp-${stamp}`
  const report = typeof log === 'function' ? log : () => {}

  const expected = expectedSha256 === undefined ? await lookupExpectedSha256(v, arch) : expectedSha256
  if (typeof expected !== 'string' || !SHA256_HEX_RE.test(expected.trim())) {
    throw new ClashProxyError('E_BINARY_DIGEST', `no usable expected sha256 for ${asset}`)
  }

  try {
    await mkdir(dir, { recursive: true })

    let bytes = 0
    let actualDigest = ''
    try {
      report(`download ${redactUrl(downloadUrl)}`)
      const res = await fetch(downloadUrl, {
        headers: { 'user-agent': 'dsh-clash-proxy' },
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      })
      if (!res.ok) throw new ClashProxyError('E_BINARY_HTTP', `download of ${redactUrl(downloadUrl)} returned HTTP ${res.status}`)
      if (!res.body) throw new ClashProxyError('E_BINARY_DOWNLOAD', 'download response has no body')
      const hash = createHash('sha256')
      const hasher = new Transform({
        transform(chunk, _encoding, callback) {
          hash.update(chunk)
          bytes += chunk.length
          callback(null, chunk)
        },
      })
      await pipeline(Readable.fromWeb(res.body), hasher, createWriteStream(partPath, { mode: 0o600 }))
      actualDigest = hash.digest('hex')
    } catch (err) {
      if (err instanceof ClashProxyError) throw err
      throw new ClashProxyError('E_BINARY_DOWNLOAD', `download of ${redactUrl(downloadUrl)} failed: ${errorDetail(err)}`, err)
    }
    if (bytes === 0) throw new ClashProxyError('E_BINARY_DOWNLOAD', `download of ${asset} was empty`)

    report(`downloaded ${bytes} bytes, verifying sha256`)
    if (actualDigest !== expected.trim().toLowerCase()) {
      throw new ClashProxyError('E_BINARY_CHECKSUM', `sha256 mismatch for ${asset}; refusing to install`)
    }

    try {
      await pipeline(createReadStream(partPath), createGunzip(), createWriteStream(tmpPath, { mode: 0o700 }))
    } catch (err) {
      if (err instanceof ClashProxyError) throw err
      if (isZlibError(err)) throw new ClashProxyError('E_BINARY_GUNZIP', `asset ${asset} is not valid gzip: ${errorMessage(err)}`, err)
      throw err
    }

    await chmod(tmpPath, 0o755)
    await rename(tmpPath, target)
    await rm(partPath, { force: true }).catch(() => {})
    if (!(await isExecutable(target))) {
      // noexec mount: leave nothing behind that looks installed.
      await rm(target, { force: true }).catch(() => {})
      throw new ClashProxyError('E_BINARY_NOT_EXECUTABLE', `installed binary is not executable at ${target} (noexec mount?)`)
    }
    report(`installed ${target}`)
    return target
  } catch (err) {
    await rm(partPath, { force: true }).catch(() => {})
    await rm(tmpPath, { force: true }).catch(() => {})
    if (err instanceof ClashProxyError) throw err
    throw new ClashProxyError('E_BINARY_INSTALL', `binary install failed: ${errorMessage(err)}`, err)
  }
}

async function readBinaryRecord() {
  try {
    const record = JSON.parse(await readFile(path.join(dataPaths().dataDir, 'binary.json'), 'utf8'))
    return record && typeof record === 'object' && !Array.isArray(record) ? record : {}
  } catch {
    return {}
  }
}

async function writeBinaryRecord(patch) {
  const { dataDir } = dataPaths()
  try {
    await mkdir(dataDir, { recursive: true })
    const current = await readBinaryRecord()
    const next = { ...current, [patch.version]: patch, updatedAt: new Date().toISOString() }
    const file = path.join(dataDir, 'binary.json')
    const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
    await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 })
    await rename(tmp, file)
  } catch {
    // Pin record is diagnostic only; never fail an install over it.
  }
}

function versionParts(version) {
  const match = /^v(\d+)\.(\d+)\.(\d+)/.exec(String(version))
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined
}

function compareVersions(a, b) {
  const pa = versionParts(a)
  const pb = versionParts(b)
  if (!pa || !pb) return String(a).localeCompare(String(b))
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

/** Newest still-executable binary recorded in `binary.json`. */
async function newestUsableBinary() {
  const record = await readBinaryRecord()
  const versions = Object.keys(record)
    .filter((v) => v && v !== 'latest' && record[v] && typeof record[v].path === 'string')
    .sort(compareVersions)
    .reverse()
  for (const version of versions) {
    const found = await findUsableBinary(version)
    if (found) return { path: found, version }
  }
  return undefined
}

/**
 * Ensure a usable kernel binary exists (installing when needed).
 * @param {{ version: string, arch?: string, log?: (msg: string) => void, force?: boolean }} options
 * @returns {Promise<{ path: string, version: string, downloaded: boolean }>}
 */
export async function ensureBinary({ version, arch = process.arch, log, force = false } = {}) {
  const report = typeof log === 'function' ? log : () => {}
  let v = normalizeVersion(version)

  if (v === 'latest') {
    if (force) {
      v = normalizeVersion(await resolveLatestVersion())
    } else {
      let resolved
      try {
        resolved = normalizeVersion(await resolveLatestVersion())
      } catch (err) {
        // Offline / rate-limited: fall back to the newest binary we already installed.
        const fallback = await newestUsableBinary()
        if (fallback) {
          report(`github api unavailable, reusing installed ${fallback.version}`)
          return { path: fallback.path, version: fallback.version, downloaded: false }
        }
        throw err
      }
      const found = await findUsableBinary(resolved)
      if (found) return { path: found, version: resolved, downloaded: false }
      v = resolved
    }
  } else if (!force) {
    const found = await findUsableBinary(v)
    if (found) return { path: found, version: v, downloaded: false }
  }

  const expected = await lookupExpectedSha256(v, arch)
  const installedPath = await downloadBinary({ version: v, destPath: binaryPathFor(v), expectedSha256: expected, arch, log: report })
  await writeBinaryRecord({ version: v, arch: platformArch(arch), path: installedPath, sha256: expected, executable: true })
  return { path: installedPath, version: v, downloaded: true }
}
