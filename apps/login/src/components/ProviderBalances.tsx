import { RefreshCw } from 'lucide-react'
import { copy, integrations, visibleProviders, type Provider, type CreditBalance } from '@/lib/creator'
import { useI18n } from '@/lib/i18n'

export function ProviderBalances({ authorized, balances, refresh }: {
  authorized: Provider[]; balances: CreditBalance[]; refresh: () => void
}) {
  const { locale } = useI18n()
  const t = copy[locale]
  const numbers = new Intl.NumberFormat(locale, {maximumFractionDigits: 2})
  const character = balances.find(row => row.provider === 'tripo_character')
  const labels = visibleProviders.map(provider => ({
    label: String(integrations[provider].name), provider, row: balances.find(entry => entry.provider === provider),
  }))
  if (character) labels.push({
    label: { en: 'Tripo character generation', ja: 'Tripo 高精細キャラクター生成', 'zh-CN': 'Tripo 精细造人' }[locale],
    provider: 'tripo', row: character,
  })
  return <section className="cp-panel cp-quota"><header><h2>{t.balance}</h2>
    <button className="cp-icon" aria-label={t.refresh} onClick={refresh}><RefreshCw size={16}/></button></header>
    {labels.map(({label,provider,row}) => {
      return <div className="cp-provider-balance" key={label}>
        <h3>{label} <small>{authorized.includes(provider) ? t.enabled : t.disabled}</small></h3>
        {row ? <>
          <div className="cp-balance"><strong>{numbers.format(row.remaining)}</strong><span>{t.remaining}</span></div>
          <dl>{[[t.used,row.consumed],[t.held,row.reserved],[t.total,row.allowance]].map(([label,value]) =>
            <div key={label}><dt>{label}</dt><dd>{numbers.format(Number(value))}</dd></div>)}</dl>
        </> : authorized.includes(provider) && <p>{t.noCredits}</p>}
      </div>
    })}
  </section>
}
