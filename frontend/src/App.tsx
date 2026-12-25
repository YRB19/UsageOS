import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { UNAUTHORIZED_EVENT, getMe, isUnauthorized } from './lib/api';
import { ThemeProvider, useTheme } from './lib/theme';
import { AppShell } from './components/AppShell';
import { Button, Logo } from './components/ui';
import Alerts from './pages/Alerts';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Settings from './pages/Settings';
import { ServerCrash } from 'lucide-react';
import { cssVars } from './lib/utils';

const AccountDetail = lazy(() => import('./pages/AccountDetail'));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: true } },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AuthGate() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ['auth'], queryFn: getMe, retry: false, staleTime: Infinity });

  useEffect(() => {
    const onUnauthorized = () => qc.invalidateQueries({ queryKey: ['auth'] });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc]);

  if (me.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Logo className="h-11 w-11 animate-pulse-dot rounded-xl" />
      </div>
    );
  }

  if (me.isError) {
    if (isUnauthorized(me.error)) return <Login />;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <ServerCrash size={28} className="text-ink3" />
        <h1 className="text-lg font-semibold">Can't reach the server</h1>
        <p className="max-w-sm text-sm text-ink2">Check that the UsageOS containers are running, then try again.</p>
        <Button onClick={() => me.refetch()} loading={me.isFetching}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route
            path="account/:id"
            element={
              <Suspense fallback={<div className="h-64" />}>
                <AccountDetail />
              </Suspense>
            }
          />
          <Route path="alerts" element={<Alerts />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}

function Toasts() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="bottom-center"
      mobileOffset={{ bottom: 84 }}
      toastOptions={{ style: cssVars({ background: 'rgb(var(--surface))', color: 'rgb(var(--ink))', border: '1px solid rgb(var(--line))' }) }}
    />
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthGate />
        </BrowserRouter>
        <Toasts />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
