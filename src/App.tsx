import { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from './pages/DashboardLayout';
import { HomePage } from './pages/HomePage';

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setPathname(path);
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (pathname.startsWith('/dashboard')) {
    return <DashboardLayout currentPath={pathname} onNavigate={navigate} />;
  }

  return <HomePage onNavigate={navigate} />;
}
