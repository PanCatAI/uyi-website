export function loadStableRelease(): Promise<{ url: string; label: string; sha256: string | null } | null>

export function loadStableScanReport(release: { url: string }): Promise<{ url: string; files: number; generatedAt: string } | null>

export const verificationLabels: Record<'zh-CN' | 'en' | 'ja', { notarized: string; details: string; scan: string; report: string; file: string; copy: string; copied: string; failed: string }>
