export function loadStableRelease(): Promise<{ url: string; build: string; label: string; sha256: string | null } | null>

export function loadStableScanReport(release: { url: string; build: string; sha256: string | null }): Promise<{ url: string; files: number; generatedAt: string } | null>

export const verificationLabels: Record<'zh-CN' | 'en' | 'ja', { notarized: string; details: string; scan: string; report: string; file: string; copy: string; copied: string; failed: string }>
