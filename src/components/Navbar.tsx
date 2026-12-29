import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { UserAccount } from '../types.ts';

export type PublicRoute =
  | 'home'
  | 'features'
  | 'how-it-works'
  | 'categories'
  | 'pricing'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'login'
  | 'register-worker'
  | 'register-company'
  | 'admin-access'
  | 'dashboard';

interface NavbarProps {
  route: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  user: UserAccount | null;
}

const NAV_LINKS: { label: string; route: PublicRoute }[] = [
  { label: 'Features', route: 'features' },
  { label: 'How It Works', route: 'how-it-works' },
  { label: 'Categories', route: 'categories' },
  { label: 'Pricing', route: 'pricing' },
  { label: 'Contact', route: 'contact' },
];

export function Navbar({ route, onNavigate, user }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (target: PublicRoute) => {
    setMobileOpen(false);
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/85">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Official brand logo */}
        <button
          type="button"
          onClick={() => go('home')}
          aria-label="HumanConnect home"
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded-sm py-1"
        >
          <img
            src="/assets/aistudio/file_000000009e70920e9dab1b7e7b839937_ff9afdfc.png"
            alt="HumanConnect — Help AI Learn. Get Paid."
            className="h-11 sm:h-12 w-auto object-contain mix-blend-multiply"
          />
        </button>

        {/* Zone 2: 4 single-line nav links */}
        <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-slate-600" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => go(item.route)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors duration-150 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded-sm ${
                  active
                    ? 'text-slate-950 underline underline-offset-[10px] decoration-violet-600 decoration-2'
                    : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          <button
            type="button"
            onClick={() => go(user ? 'dashboard' : 'login')}
            className="px-5 py-2.5 text-[13px] font-semibold tracking-[-0.01em] text-white bg-gradient-to-r from-[#0B1426] via-blue-700 to-violet-700 rounded-md hover:opacity-95 transition-opacity duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
          >
            {user ? 'Open Workspace' : 'Sign In'}
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden h-11 w-11 flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 shrink-0"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-1 shadow-lg">
          {NAV_LINKS.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => go(item.route)}
              className={`w-full text-left px-3 py-3 text-sm font-medium rounded-md ${
                route === item.route ? 'bg-violet-50 text-violet-950 font-semibold' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => go(user ? 'dashboard' : 'login')}
              className="w-full px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#0B1426] via-blue-700 to-violet-700 rounded-md hover:opacity-95 transition-opacity"
            >
              {user ? 'Open Workspace' : 'Sign In'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
