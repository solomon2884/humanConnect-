import type { PublicRoute } from './Navbar.tsx';

interface FooterProps {
  onNavigate: (route: PublicRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const go = (target: PublicRoute) => {
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#071021] text-slate-300 border-t border-slate-800/90">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-4">
          <button
            type="button"
            onClick={() => go('home')}
            aria-label="HumanConnect home"
            className="inline-flex items-center bg-white rounded-lg px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <img
              src="/assets/aistudio/file_000000009e70920e9dab1b7e7b839937_ff9afdfc.png"
              alt="HumanConnect — Help AI Learn. Get Paid."
              className="h-14 w-auto object-contain"
            />
          </button>
          <p className="text-sm text-slate-300 max-w-md leading-relaxed">
            <span className="font-semibold text-violet-300">Help AI Learn. Get Paid.</span> A global human contribution marketplace connecting AI companies, research laboratories, and technology teams with skilled contributors for language data, evaluation, and testing.
          </p>
          <p className="text-xs text-slate-500 max-w-md leading-relaxed pt-1">
            Sample profiles, tasks, funding orders, and balances labeled DEMO are isolated sandbox records and do not represent live funds, escrow accounts, or verified third-party organisations.
          </p>
        </div>

        <div className="md:col-span-2 md:col-start-7">
          <h3 className="text-xs font-semibold text-white tracking-wide mb-4">Platform</h3>
          <ul className="space-y-3 text-sm text-slate-400">
            <li><button type="button" onClick={() => go('features')} className="hover:text-white transition-colors">Features</button></li>
            <li><button type="button" onClick={() => go('how-it-works')} className="hover:text-white transition-colors">How It Works</button></li>
            <li><button type="button" onClick={() => go('categories')} className="hover:text-white transition-colors">Task Categories</button></li>
            <li><button type="button" onClick={() => go('pricing')} className="hover:text-white transition-colors">Pricing &amp; Fees</button></li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h3 className="text-xs font-semibold text-white tracking-wide mb-4">Accounts</h3>
          <ul className="space-y-3 text-sm text-slate-400">
            <li><button type="button" onClick={() => go('register-worker')} className="hover:text-white transition-colors">Join as Contributor</button></li>
            <li><button type="button" onClick={() => go('register-company')} className="hover:text-white transition-colors">Hire Contributors</button></li>
            <li><button type="button" onClick={() => go('login')} className="hover:text-white transition-colors">Sign In</button></li>
          </ul>
        </div>

        <div className="md:col-span-2">
          <h3 className="text-xs font-semibold text-white tracking-wide mb-4">Governance</h3>
          <ul className="space-y-3 text-sm text-slate-400">
            <li><button type="button" onClick={() => go('privacy')} className="hover:text-white transition-colors">Privacy Policy</button></li>
            <li><button type="button" onClick={() => go('terms')} className="hover:text-white transition-colors">Terms of Service</button></li>
            <li><button type="button" onClick={() => go('contact')} className="hover:text-white transition-colors">Contact &amp; Reports</button></li>
            <li><button type="button" onClick={() => go('admin-access')} className="hover:text-white transition-colors">Admin Console</button></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} HumanConnect. All rights reserved.</span>
          <span>Payments operate in test / manual-review mode until live gateway credentials are verified.</span>
        </div>
      </div>
    </footer>
  );
}
