import { createRootRoute, Outlet, useLocation } from '@tanstack/react-router'
import { LoginShell } from '@/components/LoginShell'
import { Toaster } from '@/components/ui/sonner'
import { I18nProvider } from '@/lib/i18n'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const creator = useLocation().pathname.replace(/\/$/, '') === '/creator'
  return (
    <I18nProvider>
      {creator ? <Outlet /> : <LoginShell><Outlet /></LoginShell>}
      <Toaster position="bottom-right" offset={{ bottom: 64, right: 28 }} />
    </I18nProvider>
  )
}
