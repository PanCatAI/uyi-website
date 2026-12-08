import { useEffect, useState } from 'react'
import { checksumCopyLabels, loadStableRelease } from '../../../../public/stable-release.js'
import { buttonVariants } from '@/components/ui/button'
import { UYI_WAITLIST_URL } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function MacDownloadButton() {
  const { locale, t } = useI18n()
  const labels = checksumCopyLabels[locale]
  const [status, setStatus] = useState<'copied' | 'failed' | null>(null)
  const [release, setRelease] = useState<Awaited<ReturnType<typeof loadStableRelease>>>(null)
  useEffect(() => {
    let mounted = true
    void loadStableRelease().then(value => { if (mounted) setRelease(value) })
    return () => { mounted = false }
  }, [])
  const sha256 = release?.sha256
  return (
    <>
      <a href={release?.url ?? UYI_WAITLIST_URL}
        className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'w-full')}>
        {release ? t.downloadMacButton + ' · ' + release.label : t.waitlistButton}
      </a>
      {sha256 && (
        <div className="min-w-0 w-full text-xs text-muted-foreground">
          SHA-256 <code className="select-text font-mono [overflow-wrap:anywhere]">{sha256}</code>
          <button type="button" className="ml-2 rounded border px-2 py-1"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(sha256)
                setStatus('copied')
              } catch {
                setStatus('failed')
              }
            }}>{labels.copy}</button>
          <span role="status">{status && ' ' + labels[status]}</span>
        </div>
      )}
    </>
  )
}
