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
    return { url, build: String(build), sha256: checksum, label: 'v' + version + ' · ' + (size / 1000000).toFixed(1) + ' MB' }
  } catch {
    return null
  }
}

export async function loadStableScanReport(release) {
  if (!release.sha256) return null
  const url = release.url.replace(/\.dmg$/, '.virustotal.json')
  try {
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    })
    if (!response.ok) return null
    const { schema_version, build, channel, dmg_sha256, passed, summary, generated_at: generatedAt } = await response.json()
    if (schema_version !== 1 || channel !== 'stable' || String(build) !== release.build ||
        passed !== true || typeof dmg_sha256 !== 'string' ||
        dmg_sha256.toLowerCase() !== release.sha256.toLowerCase()) return null
    if (!Number.isSafeInteger(summary?.files) || summary.files < 1 ||
        summary.malicious !== 0 || summary.suspicious !== 0 ||
        typeof generatedAt !== 'string' || !Number.isFinite(Date.parse(generatedAt))) return null
    return { url, files: summary.files, generatedAt }
  } catch {
    return null
  }
}

export const verificationLabels = {
  'zh-CN': { notarized: 'Apple 已公证', details: '验证详情', scan: '发布前病毒扫描', report: '查看报告', file: '校验文件', copy: '复制', copied: '已复制', failed: '复制失败，请手动复制' },
  en: { notarized: 'Apple notarized', details: 'Verify download', scan: 'Pre-release malware scan', report: 'View report', file: 'Checksum file', copy: 'Copy', copied: 'Copied', failed: 'Copy failed. Please copy manually.' },
  ja: { notarized: 'Apple 公証済み', details: '検証情報', scan: '公開前ウイルススキャン', report: 'レポートを見る', file: 'チェックサムファイル', copy: 'コピー', copied: 'コピー済み', failed: 'コピーできませんでした。手動でコピーしてください。' },
}
