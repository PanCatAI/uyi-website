import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, Download, RefreshCw } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { fetchStudioJobs, studioCopy, verifiedFile, type StudioJob } from '@/lib/studio'
import './StudioPanel.css'

const mcpUrl = 'http://127.0.0.1:18787/mcp'
const examples = {
  local: '# UYI_CREATOR_KEY + DASHSCOPE_API_KEY\nuyi-creator-studio',
  Codex: '[mcp_servers.creator]\nurl = "' + mcpUrl + '"\nbearer_token_env_var = "UYI_CREATOR_KEY"',
  'Claude Code': JSON.stringify({ mcpServers: { creator: {
    type: 'http', url: mcpUrl, headers: { Authorization: 'Bearer ${UYI_CREATOR_KEY}' },
  } } }, null, 2),
}

function fileSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + ' KiB'
  return (bytes / 1024 ** 2).toFixed(2) + ' MiB'
}

function elapsed(ms: number | null, missing: string) {
  return ms == null ? missing : (ms / 1000).toFixed(2) + ' s'
}

function StudioSetup() {
  const { locale } = useI18n()
  const t = studioCopy[locale]
  const [client, setClient] = useState<keyof typeof examples>('local')
  return <details className="studio-setup">
    <summary>{t.setup}</summary><p>{t.guide}</p>
    <div className="cp-services">
      {(Object.keys(examples) as (keyof typeof examples)[]).map(key =>
        <button key={key} aria-pressed={client === key} onClick={() => setClient(key)}>{key === 'local' ? t.local : key}</button>)}
    </div>
    <div className="cp-code"><pre><code>{examples[client]}</code></pre></div>
  </details>
}

function Preview({ job, view }: { job: StudioJob; view: string }) {
  const { locale } = useI18n()
  const t = studioCopy[locale]
  const [url, setUrl] = useState('')
  const preview = useQuery({
    queryKey: ['studio-preview', job.job_id, view],
    queryFn: ({ signal }) => verifiedFile(job, view + '.png', signal),
    staleTime: Infinity, gcTime: 0,
  })
  useEffect(() => {
    if (!preview.data) return
    const image = URL.createObjectURL(preview.data)
    setUrl(image)
    return () => URL.revokeObjectURL(image)
  }, [preview.data])
  if (preview.isError) return <div><p role="alert">{t.error}</p><button className="cp-button" onClick={() => void preview.refetch()}>{t.refresh}</button></div>
  return url ? <img src={url} alt={job.project + ' · ' + (view === 'plan' ? t.plan : t.perspective)} /> : <p>{t.loading}</p>
}

function FileList({ job }: { job: StudioJob }) {
  const { locale } = useI18n()
  const t = studioCopy[locale]
  const [pending, setPending] = useState('')
  const [failed, setFailed] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  async function download(name: string) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setPending(name)
    setFailed(false)
    try {
      const file = await verifiedFile(job, name, controller.signal)
      if (controller.signal.aborted) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = job.project + '-' + job.job_id.slice(0, 8) + '-' + name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      setFailed(true)
    } finally {
      active.current = null
      setPending('')
    }
  }

  return <div className="studio-files">
    <h3>{t.files}</h3>
    {Object.entries(job.artifacts).map(([name, file]) =>
      <button key={name} disabled={!!pending} aria-label={t.download + ' ' + name}
        onClick={() => void download(name)}>
        <Download size={15} /><span>{name}</span><small>{pending === name ? t.loading : fileSize(file.bytes)}</small>
      </button>)}
    <small>{t.verify}</small>
    {failed && <p role="alert">{t.error}</p>}
  </div>
}

function Project({ jobs }: { jobs: StudioJob[] }) {
  const { locale } = useI18n()
  const t = studioCopy[locale]
  const [jobId, setJobId] = useState('')
  const [view, setView] = useState('perspective')
  const job = jobs.find(j => j.job_id === jobId) ?? jobs[0]
  const versions = jobs.filter(j => j.status === 'succeeded').reverse().map(j => j.job_id)
  function version(id: string) {
    const n = versions.indexOf(id)
    return n === -1 ? id.slice(0, 8) : 'v' + (n + 1)
  }
  return <div className="studio-project">
    <div className="studio-canvas">
      {job.status === 'succeeded' ? <>
        <div className="studio-frame"><Preview key={job.job_id + view} job={job} view={view} /></div>
        <div className="cp-services">{(['perspective', 'plan'] as const).map(id =>
          <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>{t[id]}</button>)}</div>
      </> : <div className="studio-frame">
        {job.status === 'failed' ? <p role="alert">{job.error === 'timeout' ? t.timeout : t.build_failed}</p>
          : <p role="status">{job.status === 'cancelled' ? t.cancelled : t.pending}</p>}
      </div>}
    </div>
    <div className="studio-detail">
      <label>{t.versions}
        <select value={job.job_id} onChange={e => setJobId(e.target.value)}>
          {jobs.map(j => <option key={j.job_id} value={j.job_id}>{version(j.job_id)} · {t[j.status]} · {new Date(j.created_at * 1000).toLocaleString(locale)}</option>)}
        </select>
      </label>
      <div className="studio-job"><small>{t.job} <code>{job.job_id}</code></small>
        {job.base_version && <small>{t.base} {version(job.base_version)}</small>}
        <small>{t.time} {elapsed(job.compute_ms, t.unknown)}</small>
        <small>{t.files} {fileSize(Object.values(job.artifacts).reduce((n, file) => n + file.bytes, 0))}</small>
      </div>
      {job.status === 'succeeded' && <FileList key={job.job_id} job={job} />}
    </div>
  </div>
}

export function StudioPanel({ keyId }: { keyId: string }) {
  const { locale } = useI18n()
  const t = studioCopy[locale]
  const [project, setProject] = useState('')
  const query = useQuery({
    queryKey: ['studio-jobs', keyId], queryFn: ({ signal }) => fetchStudioJobs(signal),
    gcTime: 0, retry: false,
    refetchInterval: q => !q.state.error && q.state.data?.jobs.some(j => j.status === 'running' || j.status === 'queued') ? 4000 : false,
  })
  const data = query.data
  const names = [...new Set(data?.jobs.map(j => j.project))]
  const active = names.includes(project) ? project : names[0]
  return <section className="cp-panel cp-studio" aria-label={t.title}>
    <header><Box size={20}/><h2>{t.title}</h2>
      <button className="cp-icon" aria-label={t.refresh} disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={17}/></button>
    </header>
    {query.isError ? <p role="alert">{query.error.message === '401' ? t.expired : t.unavailable}</p>
      : !data ? <p role="status">{t.loading}</p>
      : !active ? <p>{t.empty}</p>
      : <>
        <div className="studio-overview">
          <label>{t.project}<select value={active} onChange={e => setProject(e.target.value)}>
            {names.map(name => <option key={name}>{name}</option>)}
          </select></label>
          <div><small>{t.total} · {t.time}</small><strong>{elapsed(data.compute_ms, t.unknown)}</strong></div>
          <div><small>{t.total} · {t.storage}</small><strong>{fileSize(data.storage_bytes)}</strong></div>
        </div>
        <Project key={active} jobs={data.jobs.filter(j => j.project === active)} />
        <p className="cp-hint">{t.note}</p>
      </>}
    <StudioSetup/>
  </section>
}
