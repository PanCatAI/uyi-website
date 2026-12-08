import { useEffect, useState } from 'react'
import { loadStableRelease, loadStableScanReport, verificationLabels } from '../../../../public/stable-release.js'
import { buttonVariants } from '@/components/ui/button'
import { UYI_WAITLIST_URL } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function MacDownloadButton() {
  const { locale, t } = useI18n()
  const labels = verificationLabels[locale]
  const [status, setStatus] = useState<'copied' | 'failed' | null>(null)
  const [release, setRelease] = useState<Awaited<ReturnType<typeof loadStableRelease>>>(null)
  const [scan, setScan] = useState<Awaited<ReturnType<typeof loadStableScanReport>>>(null)
  useEffect(() => {
    let mounted = true
    void loadStableRelease().then(async value => {
      if (!mounted) return
      setRelease(value)
      if (value) {
        const report = await loadStableScanReport(value)
        if (mounted) setScan(report)
      }
    })
    return () => { mounted = false }
  }, [])
  const sha256 = release?.sha256
  return (
    <>
      <a href={release?.url ?? UYI_WAITLIST_URL}
        className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'w-full')}>
        {release ? t.downloadMacButton + ' · ' + release.label : t.waitlistButton}
      </a>
      {release && (
        <details className="release-verification !mt-2">
          <summary>
            <span>{labels.notarized}</span>
            <span className="release-verification__hint">{labels.details}</span>
          </summary>
          <div className="release-verification__panel">
            <div className="release-verification__scan">
              {scan && (
                <span title={scan.generatedAt}>
                  {labels.scan} · <a href={scan.url}>{labels.report}</a>
                </span>
              )}
            </div>
            {sha256 && (
              <div>
                SHA-256
                <code>{sha256}</code>
                <div className="release-verification__actions">
                  <button type="button" onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(sha256)
                      setStatus('copied')
                    } catch {
                      setStatus('failed')
                    }
                  }}>{labels.copy}</button>
                  <a href={release.url + '.sha256'}>{labels.file}</a>
                  <span role="status">{status && labels[status]}</span>
                </div>
              </div>
            )}
          </div>
        </details>
      )}
    </>
  )
}
