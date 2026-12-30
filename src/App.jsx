import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import ClickTrail from './audit/ClickTrail'
import Layout from './components/Layout'
import RequireAuth from './auth/RequireAuth'
import SessionExpiredDialog from './auth/SessionExpiredDialog'
import { AiProvider } from './context/AiContext'
import { ThemeProvider } from './context/ThemeContext'
import PageShell from './components/nav/PageShell'
import { MODULES, isModuleAvailable } from './modules'
import { Navigation } from './modules/navigation'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))

function Placeholder({ title }) {
  return (
    <div className="p-8">
      <h2 className="text-lg font-semibold text-content">{title}</h2>
      <p className="mt-1 text-sm text-subtle">Coming soon.</p>
    </div>
  )
}

// Build route elements from all registered modules. Built once here, as lazy()
// must be; which of them this deployment has is decided while rendering.
const navItems = Navigation.items(MODULES)
const moduleRoutes = MODULES.flatMap(m =>
  m.routes.map(r => ({
    module: m,
    path: r.path,
    shell: Navigation.shellOf(r.path, navItems),
    element: r.load
      ? lazy(r.load)
      : () => <Placeholder title={r.placeholder ?? r.path} />,
  }))
)

export default function App() {
  return (
    <RequireAuth>
      <ClickTrail />
      <ThemeProvider>
      <AiProvider>
      <Layout>
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        {moduleRoutes.filter(r => isModuleAvailable(r.module)).map(({ path, shell, element: Component }) => (
          <Route key={path} path={path} element={<PageShell shell={shell}><Component /></PageShell>} />
        ))}
      </Routes>
      </Suspense>
      </Layout>
      </AiProvider>
      </ThemeProvider>
      <SessionExpiredDialog />
    </RequireAuth>
  )
}
