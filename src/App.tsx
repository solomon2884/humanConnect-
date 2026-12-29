import { useCallback, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from './lib/api.ts';
import { signOutFirebase } from './lib/firebase.ts';
import type { PlatformConfig, TaskCategory, TaskItem, UserAccount } from './types.ts';
import { Navbar, type PublicRoute } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { PublicPages } from './components/PublicPages.tsx';
import { AuthPages } from './components/AuthPages.tsx';
import { WorkerDashboard } from './components/WorkerDashboard.tsx';
import { CompanyDashboard } from './components/CompanyDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

const ROUTE_TITLES: Record<PublicRoute, string> = {
  home: 'HumanConnect — Remote Jobs, AI Tasks & Language Work',
  features: 'Features — HumanConnect | Everything You Need to Work, Earn and Connect',
  'how-it-works': 'How It Works — HumanConnect',
  categories: 'Task Categories — HumanConnect',
  pricing: 'Pricing & Payouts — HumanConnect',
  contact: 'Contact & Reports — HumanConnect',
  privacy: 'Privacy Policy — HumanConnect',
  terms: 'Terms of Service — HumanConnect',
  login: 'Sign In — HumanConnect',
  'register-worker': 'Join as Contributor — HumanConnect',
  'register-company': 'Register Company — HumanConnect',
  'admin-access': 'Admin Console — HumanConnect',
  dashboard: 'Workspace — HumanConnect',
};

export default function App() {
  const [route, setRoute] = useState<PublicRoute>('home');
  const [categoryPreset, setCategoryPreset] = useState<TaskCategory | 'all'>('all');
  const [user, setUser] = useState<UserAccount | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [config, setConfig] = useState<PlatformConfig | null>(null);

  const loadPublic = useCallback(async () => {
    try {
      const [cfgRes, taskRes] = await Promise.all([
        apiRequest<{ config: PlatformConfig }>('/api/config/public'),
        apiRequest<{ tasks: TaskItem[] }>('/api/tasks?pageSize=20'),
      ]);
      setConfig(cfgRes.config);
      setTasks(taskRes.tasks);
    } catch {
      // Keep UI functional even if API briefly restarts
    }
  }, []);

  useEffect(() => {
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    document.title = ROUTE_TITLES[route] ?? 'HumanConnect — Help AI Learn. Get Paid.';
    const canonicalHref = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;
  }, [route]);

  const handleNavigate = useCallback(
    (nextRoute: PublicRoute, preset?: TaskCategory | 'all') => {
      if (nextRoute === 'categories') {
        setCategoryPreset(preset ?? 'all');
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleAuthenticated = (authedUser: UserAccount) => {
    setUser(authedUser);
    setRoute('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    setAuthToken(null);
    setUser(null);
    await signOutFirebase().catch(() => undefined);
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isAuthPage =
    route === 'login' ||
    route === 'register-worker' ||
    route === 'register-company' ||
    route === 'admin-access';

  const isDashboard = route === 'dashboard' && user !== null;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar route={route} onNavigate={handleNavigate} user={user} />

      <div className="flex-1">
        {isDashboard && user ? (
          user.role === 'worker' ? (
            <WorkerDashboard
              user={user}
              config={config}
              onSignOut={handleSignOut}
              onTasksChanged={loadPublic}
            />
          ) : user.role === 'company' ? (
            <CompanyDashboard
              user={user}
              config={config}
              onSignOut={handleSignOut}
              onTasksChanged={loadPublic}
            />
          ) : (
            <AdminDashboard
              user={user}
              onSignOut={handleSignOut}
              onConfigUpdated={setConfig}
            />
          )
        ) : isAuthPage ? (
          <AuthPages
            route={route}
            config={config}
            onAuthenticated={handleAuthenticated}
            onNavigate={handleNavigate}
          />
        ) : (
          <PublicPages
            route={route}
            onNavigate={handleNavigate}
            tasks={tasks}
            config={config}
            user={user}
            initialCategory={categoryPreset}
          />
        )}
      </div>

      {!isDashboard && <Footer onNavigate={handleNavigate} />}
    </div>
  );
}
