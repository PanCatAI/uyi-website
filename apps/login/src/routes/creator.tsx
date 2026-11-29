import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Copy, KeyRound, RefreshCw, Terminal } from 'lucide-react'
import { copy, curlExample, integrations, type CreatorAccount, type Provider } from '@/lib/creator'
import { useI18n } from '@/lib/i18n'
import '@/creator.css'

export const Route = createFileRoute('/creator')({ component: CreatorPortal })

async function loadAccount() {
  const response = await fetch('/api/creator/account', { credentials: 'same-origin', cache: 'no-store' })
  if (response.status === 401 || response.status === 403) return { status: response.status }
  if (!response.ok) throw new Error('unavailable')
  const origin = response.headers.get('X-UYi-API-Origin')
  if (!origin || new URL(origin).protocol !== 'https:') throw new Error('unavailable')
  return { status: 200, account: await response.json() as CreatorAccount, origin }
}

export function CreatorPortal() {
  const { locale, setLocale } = useI18n()
  const t = copy[locale]
  const info = useQuery({ queryKey: ['creator-account'], queryFn: loadAccount, retry: false, gcTime: 0 })
  const account = info.data?.account
  const [secret, setSecret] = useState('')
  const [provider, setProvider] = useState<Provider | null>(null)
  const [confirm, setConfirm] = useState<'replace' | 'revoke' | null>(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const availableGuides: Provider[] = ['tripo']
  const selected = provider ?? availableGuides.find(p => account?.providers.includes(p)) ?? 'tripo'
  useEffect(() => {
    document.title = 'Creator Portal · UYi'
    const clear = () => setSecret('')
    window.addEventListener('pagehide', clear)
    return () => window.removeEventListener('pagehide', clear)
  }, [locale])

  async function change(method: 'POST' | 'DELETE') {
    if (!account || pending) return
    setPending(true); setNotice(''); setSecret('')
    try {
      const r = await fetch('/api/creator/key', { method, credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: account.revision }) })
      if (r.status === 409) setNotice(t.stale)
      else if (!r.ok) setNotice(t.error)
      else if (method === 'POST') setSecret((await r.json()).secret)
    } catch { setNotice(t.error) }
    finally { setConfirm(null); await info.refetch(); setPending(false) }
  }
  async function copyCurrentKey() {
    if (!account || pending) return
    setPending(true); setNotice('')
    try {
      const response = await fetch('/api/creator/key', { method: 'GET', credentials: 'same-origin', cache: 'no-store',
        headers: { 'X-UYi-Copy-Key': '1' } })
      if (!response.ok) {
        setNotice(response.status === 409 ? t.stale : t.error)
        await info.refetch()
        return
      }
      const { secret: value } = await response.json()
      if (typeof value !== 'string' || !value) throw new Error('missing key')
      try { await navigator.clipboard.writeText(value); setNotice(t.copied) }
      catch { setSecret(value); setNotice(t.failedCopy) }
    } catch { setNotice(t.error) }
    finally { setPending(false) }
  }
  async function copyText(text: string) {
    try { await navigator.clipboard.writeText(text); setNotice(t.copied) }
    catch { setNotice(t.failedCopy) }
  }
  async function logout() {
    setSecret(''); setPending(true)
    try {
      const r = await fetch('/api/creator/logout', { method: 'POST', credentials: 'same-origin' })
      if (!r.ok && r.status !== 401) throw new Error('logout')
      window.location.replace('/creator')
    } catch { setNotice(t.error); setPending(false) }
  }
  const status = info.data?.status
  const endpoint = info.data?.origin ?? ''
  const button = (text: string, action: () => void, primary = false) => <button className={primary ? 'cp-primary' : 'cp-button'} disabled={pending} onClick={action}>{text}</button>
  return <div className="creator-portal">
    <header className="cp-nav"><a href="/" aria-label="UYi">UYI</a>
      <div><select aria-label="Language" value={locale} onChange={e => setLocale(e.target.value as keyof typeof copy)}><option value="en">EN</option><option value="ja">日本語</option><option value="zh-CN">中文</option></select>
      {(account || status === 403) && button(t.logout, logout)}</div>
    </header>
    <main>
      <header className="cp-hero"><div><h1>Creator Portal</h1><p>{t.intro}</p></div></header>
      {info.isPending ? <p role="status">{t.busy}</p> : info.isError ? <section className="cp-panel"><p role="alert">{t.unavailable}</p>{button(t.retry, () => void info.refetch())}</section>
        : status === 401 ? <section className="cp-panel cp-entry"><KeyRound aria-hidden="true" /><div><h2>{t.signin}</h2><p>{t.loginHint}</p>
          {new URLSearchParams(window.location.search).get('error') && <p role="alert">{t.signinError}</p>}</div>
          <form action="/api/creator/start" method="post"><button type="submit" className="cp-primary">{t.signin} <ArrowUpRight size={17}/></button></form></section>
        : status === 403 ? <section className="cp-panel"><p>{t.noGrant}</p>{button(t.refresh, () => void info.refetch())}</section>
        : account && <>
          <div className="cp-grid">
            <section className="cp-panel cp-key"><header><KeyRound size={20}/><h2>API Key</h2><span className={'cp-badge ' + (account.hasKey ? 'active' : '')}>{account.hasKey ? t.active : t.empty}</span></header>
              {secret ? <><label className="cp-hint" htmlFor="issued-secret">{t.once}</label><textarea id="issued-secret" readOnly spellCheck={false} value={secret} onFocus={e => e.target.select()}/>
                <div className="cp-actions">{button(t.copy, () => void copyText(secret), true)}{button(t.saved, () => {setSecret(''); setNotice('')})}</div></>
              : <><p>{account.hasKey ? (account.canRevealKey ? t.activeHint : t.legacyHint) : t.emptyHint}</p><small>{t.grant}</small>
                <div className="cp-tags">{account.providers.filter(p => availableGuides.includes(p)).map(p => <span key={p}>{integrations[p]?.name ?? p}</span>)}</div>
                {confirm ? <><p role="alert">{confirm === 'replace' ? t.confirmRotate : t.confirmRevoke}</p><div className="cp-actions">{button(t.cancel, () => setConfirm(null))}{button(confirm === 'replace' ? t.rotate : t.revoke, () => void change(confirm === 'replace' ? 'POST' : 'DELETE'), true)}</div></>
                  : <div className="cp-actions">{account.hasKey && account.canRevealKey && button(t.copyKey, () => void copyCurrentKey(), true)}{button(account.hasKey ? t.rotate : t.create, () => account.hasKey ? setConfirm('replace') : void change('POST'), !account.hasKey)}
                    {account.hasKey && button(t.revoke, () => setConfirm('revoke'))}</div>}</>}
            </section>
            <section className="cp-panel cp-quota"><header><h2>{t.balance}</h2><button className="cp-icon" aria-label={t.refresh} onClick={() => void info.refetch()}><RefreshCw size={16}/></button></header>
              <div className="cp-balance"><strong>{account.remaining.toLocaleString(locale)}</strong><span>{t.remaining}</span></div>
              <div className="cp-meter" aria-hidden="true"><i style={{width: Math.min(100,100 * account.remaining / (account.allowance || 1)) + '%'}}/></div>
              <dl>{[[t.used, account.consumed],[t.held, account.reserved],[t.total, account.allowance]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{Number(value).toLocaleString(locale)}</dd></div>)}</dl>
            </section>
          </div>
          <section className="cp-panel cp-connect"><header><Terminal size={20}/><h2>{t.connect}</h2></header>
            <div className="cp-services">{availableGuides.map(p => <button key={p} aria-pressed={p === selected} onClick={() => { setProvider(p); setNotice('') }}>{integrations[p].name}</button>)}</div>
            {!account.providers.includes(selected) && <p>{t.restricted}</p>}
            <div className="cp-base"><small>Base URL</small><code>{endpoint + integrations[selected].base}</code><button className="cp-icon" aria-label={t.copy + " Base URL"} onClick={() => void copyText(endpoint + integrations[selected].base)}><Copy size={16}/></button></div>
            <div className="cp-code"><header><span>cURL</span><button aria-label={t.example} onClick={() => void copyText(curlExample(selected,endpoint))}><Copy size={15}/>{t.example}</button></header>
              <pre><code>{curlExample(selected,endpoint)}</code></pre></div>
            <p className="cp-hint">{t.params}</p>
          </section>
        </>}
      <p role="status" className="cp-notice">{notice}</p>
    </main>
  </div>
}
