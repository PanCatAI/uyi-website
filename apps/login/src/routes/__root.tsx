import { createRootRoute, Outlet, useLocation } from '@tanstack/react-router'
import { LoginShell } from '@/components/LoginShell'
import { Toaster } from '@/components/ui/sonner'
import { I18nProvider } from '@/lib/i18n'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const location = useLocation()
  const creator = location.pathname.replace(/\/$/, '') === '/creator'
  const login = /^\/login(?:\/|$)/.test(location.pathname)
  const explicitLocale = new URLSearchParams(location.searchStr).get('locale')
  return (
    <I18nProvider
      key={login ? (explicitLocale === null ? 'login' : `locale:${explicitLocale}`) : 'site'}
      loginSearch={login ? location.searchStr : undefined}
    >
      {creator ? <Outlet /> : <LoginShell><Outlet /></LoginShell>}
      <Toaster position="bottom-right" offset={{ bottom: 64, right: 28 }} />
    </I18nProvider>
  )
}
