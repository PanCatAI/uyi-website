const stableRoot = 'https://downloads.uyi.live/macos/stable/'

export async function loadStableRelease() {
  try {
    const response = await fetch(stableRoot + 'latest.json', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    })
    if (!response.ok) return null
    const { channel, build, url, version, size, sha256 } = await response.json()
    if (channel !== 'stable' || !/^\d+$/.test(String(build)) ||
        url !== stableRoot + 'UYI-' + build + '.dmg' ||
        typeof version !== 'string' || !/^\d+(\.\d+){1,3}$/.test(version) ||
        !Number.isSafeInteger(size) || size <= 0) return null
    const checksum = typeof sha256 === 'string' && sha256.length === 64 && /^[a-f0-9]{64}$/i.test(sha256)
      ? sha256
      : null
    return { url, sha256: checksum, label: 'v' + version + ' · ' + (size / 1000000).toFixed(1) + ' MB' }
  } catch {
    return null
  }
}

export const checksumCopyLabels = {
  'zh-CN': { copy: '复制', copied: '已复制', failed: '复制失败，请手动复制' },
  en: { copy: 'Copy', copied: 'Copied', failed: 'Copy failed. Please copy manually.' },
  ja: { copy: 'コピー', copied: 'コピー済み', failed: 'コピーできませんでした。手動でコピーしてください。' },
}
