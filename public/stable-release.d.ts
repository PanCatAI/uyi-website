export function loadStableRelease(): Promise<{ url: string; label: string; sha256: string | null } | null>

export const checksumCopyLabels: Record<'zh-CN' | 'en' | 'ja', { copy: string; copied: string; failed: string }>
