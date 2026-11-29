import { RefreshCw } from 'lucide-react'
import { copy, integrations, type Provider, type CreditBalance } from '@/lib/creator'
import { useI18n } from '@/lib/i18n'

export function ProviderBalances({ providers, balances, refresh }: {
  providers: Provider[]; balances: CreditBalance[]; refresh: () => void
}) {
  const { locale } = useI18n()
  const t = copy[locale]
  const numbers = new Intl.NumberFormat(locale, {maximumFractionDigits: 2})
  return <section className="cp-panel cp-quota"><header><h2>{t.balance}</h2>
    <button className="cp-icon" aria-label={t.refresh} onClick={refresh}><RefreshCw size={16}/></button></header>
    {providers.map(provider => {
      const row = balances.find(entry => entry.provider === provider)
      return <div className="cp-provider-balance" key={provider}>
        <h3>{integrations[provider].name}</h3>
        {row ? <>
          <div className="cp-balance"><strong>{numbers.format(row.remaining)}</strong><span>{t.remaining}</span></div>
          <dl>{[[t.used,row.consumed],[t.held,row.reserved],[t.total,row.allowance]].map(([label,value]) =>
            <div key={label}><dt>{label}</dt><dd>{numbers.format(Number(value))}</dd></div>)}</dl>
        </> : <p>{t.noCredits}</p>}
      </div>
    })}
  </section>
}
