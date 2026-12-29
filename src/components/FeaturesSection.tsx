import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BrainCircuit,
  Briefcase,
  Building2,
  Globe2,
  Languages,
  LayoutDashboard,
  Mic,
  Search,
  ShieldCheck,
  Smartphone,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { TaskCategory, UserAccount } from '../types.ts';
import type { PublicRoute } from './Navbar.tsx';

export type FeatureAudience = 'contributors' | 'companies' | 'platform';

export interface PlatformFeature {
  id: string;
  index: string;
  title: string;
  description: string;
  audience: FeatureAudience;
  audienceLabel: string;
  icon: LucideIcon;
  accent: 'navy' | 'royal' | 'purple';
  destinationLabel: string;
  route: PublicRoute;
  categoryPreset?: TaskCategory | 'all';
  requiresAuthDestination?: boolean;
  keywords: string[];
}

export const PLATFORM_FEATURES: PlatformFeature[] = [
  {
    id: 'remote-jobs',
    index: '01',
    title: 'Remote Job Opportunities',
    description:
      'Discover worldwide remote jobs including full-time, part-time, freelance, contract, and entry-level roles tailored to your skills.',
    audience: 'contributors',
    audienceLabel: 'Contributors',
    icon: Briefcase,
    accent: 'royal',
    destinationLabel: 'Browse Open Work',
    route: 'categories',
    categoryPreset: 'all',
    keywords: ['remote', 'full-time', 'part-time', 'freelance', 'contract', 'entry-level', 'jobs'],
  },
  {
    id: 'ai-training-tasks',
    index: '02',
    title: 'AI Training Tasks',
    description:
      'Earn by completing AI response evaluation, data labelling, text correction, safety checks, and interactive chatbot testing projects.',
    audience: 'contributors',
    audienceLabel: 'Contributors',
    icon: BrainCircuit,
    accent: 'purple',
    destinationLabel: 'Explore AI Tasks',
    route: 'categories',
    categoryPreset: 'ai_evaluation',
    keywords: ['ai', 'training', 'evaluation', 'labelling', 'labeling', 'chatbot', 'testing'],
  },
  {
    id: 'voice-recording',
    index: '03',
    title: 'Voice Recording Projects',
    description:
      'Connect with companies collecting natural speech and voice recordings across global languages and accents with explicit data consent.',
    audience: 'contributors',
    audienceLabel: 'Contributors',
    icon: Mic,
    accent: 'navy',
    destinationLabel: 'View Voice Projects',
    route: 'categories',
    categoryPreset: 'ng_voice_recording',
    keywords: ['voice', 'audio', 'recording', 'speech', 'multilingual', 'accents', 'global'],
  },
  {
    id: 'translation-services',
    index: '04',
    title: 'Translation Services',
    description:
      'Take on accurate translation and localization assignments across world languages while preserving tone, nuance, and cultural context.',
    audience: 'contributors',
    audienceLabel: 'Contributors',
    icon: Languages,
    accent: 'royal',
    destinationLabel: 'View Translation Work',
    route: 'categories',
    categoryPreset: 'ng_translation',
    keywords: ['translation', 'multilingual', 'english', 'spanish', 'french', 'arabic', 'localization', 'languages'],
  },
  {
    id: 'freelance-marketplace',
    index: '05',
    title: 'Freelance Marketplace',
    description:
      'Connect independent freelancers and linguistic specialists directly with companies and research organisations hiring remote talent.',
    audience: 'contributors',
    audienceLabel: 'Marketplace',
    icon: Users,
    accent: 'purple',
    destinationLabel: 'Join Marketplace',
    route: 'register-worker',
    requiresAuthDestination: true,
    keywords: ['freelance', 'marketplace', 'talent', 'specialists', 'hire', 'remote'],
  },
  {
    id: 'company-registration',
    index: '06',
    title: 'Company Registration',
    description:
      'Businesses, AI companies, and research organisations can register, build profiles, submit verification records, and publish projects.',
    audience: 'companies',
    audienceLabel: 'Companies',
    icon: Building2,
    accent: 'navy',
    destinationLabel: 'Register Company',
    route: 'register-company',
    requiresAuthDestination: true,
    keywords: ['company', 'register', 'business', 'organisation', 'publish', 'projects', 'hire'],
  },
  {
    id: 'worker-dashboard',
    index: '07',
    title: 'Worker Dashboard',
    description:
      'Manage your profile, languages, skills, task applications, assigned work, revision requests, completed projects, and earnings.',
    audience: 'contributors',
    audienceLabel: 'Workspace',
    icon: LayoutDashboard,
    accent: 'royal',
    destinationLabel: 'Open Worker Portal',
    route: 'login',
    requiresAuthDestination: true,
    keywords: ['worker', 'dashboard', 'profile', 'skills', 'applications', 'assigned', 'earnings'],
  },
  {
    id: 'secure-payments',
    index: '08',
    title: 'Secure Payment Management',
    description:
      'Track USD balances, approved earnings, Stripe payment history, invoices, and reviewed withdrawal requests in one transparent ledger.',
    audience: 'platform',
    audienceLabel: 'Payments',
    icon: ShieldCheck,
    accent: 'purple',
    destinationLabel: 'View Fees & Payouts',
    route: 'pricing',
    keywords: ['payment', 'ledger', 'earnings', 'transaction', 'withdrawal', 'payout', 'usd', 'stripe'],
  },
  {
    id: 'notifications',
    index: '09',
    title: 'Job and Task Notifications',
    description:
      'Stay updated on new opportunities, project invitations, application decisions, revision feedback, and key submission deadlines.',
    audience: 'platform',
    audienceLabel: 'Alerts',
    icon: Bell,
    accent: 'navy',
    destinationLabel: 'See Workflow Alerts',
    route: 'how-it-works',
    keywords: ['notifications', 'alerts', 'deadlines', 'updates', 'invitations', 'email'],
  },
  {
    id: 'verified-companies',
    index: '10',
    title: 'Verified Jobs and Companies',
    description:
      'Employer verification and project moderation reduce fake job listings, scams, and unverified organisations across the platform.',
    audience: 'companies',
    audienceLabel: 'Trust & Safety',
    icon: BadgeCheck,
    accent: 'royal',
    destinationLabel: 'Verification Process',
    route: 'how-it-works',
    keywords: ['verified', 'verification', 'moderation', 'scam', 'safety', 'trust', 'employer'],
  },
  {
    id: 'mobile-platform',
    index: '11',
    title: 'Mobile-Friendly Platform',
    description:
      'Discover tasks, record voice clips, submit translations, and review projects smoothly across Android phones, iPhones, tablets, and desktops.',
    audience: 'platform',
    audienceLabel: 'Accessibility',
    icon: Smartphone,
    accent: 'purple',
    destinationLabel: 'Explore on Any Device',
    route: 'categories',
    categoryPreset: 'all',
    keywords: ['mobile', 'android', 'iphone', 'tablet', 'desktop', 'responsive'],
  },
  {
    id: 'global-opportunities',
    index: '12',
    title: 'Global Opportunities',
    description:
      'Connect talented contributors and remote workers from every region with remote-first businesses, startups, and AI labs worldwide.',
    audience: 'companies',
    audienceLabel: 'Worldwide',
    icon: Globe2,
    accent: 'navy',
    destinationLabel: 'Get Started Globally',
    route: 'register-worker',
    requiresAuthDestination: true,
    keywords: ['global', 'international', 'worldwide', 'remote', 'everywhere'],
  },
];

const AUDIENCE_FILTERS: { id: 'all' | FeatureAudience; label: string }[] = [
  { id: 'all', label: 'All 12 Features' },
  { id: 'contributors', label: 'For Contributors' },
  { id: 'companies', label: 'For Companies' },
  { id: 'platform', label: 'Payments & Trust' },
];

const ICON_SURFACE: Record<PlatformFeature['accent'], string> = {
  navy: 'bg-[#0B1426] text-white',
  royal: 'bg-blue-700 text-white',
  purple: 'bg-violet-700 text-white',
};

const LINK_ACCENT: Record<PlatformFeature['accent'], string> = {
  navy: 'text-[#0B1426] group-hover:text-blue-700',
  royal: 'text-blue-700 group-hover:text-violet-700',
  purple: 'text-violet-700 group-hover:text-blue-700',
};

const BORDER_HOVER: Record<PlatformFeature['accent'], string> = {
  navy: 'hover:border-[#0B1426]/40',
  royal: 'hover:border-blue-600/50',
  purple: 'hover:border-violet-600/50',
};

interface FeatureCardProps {
  feature: PlatformFeature;
  onSelect: (feature: PlatformFeature) => void;
}

export function FeatureCard({ feature, onSelect }: FeatureCardProps) {
  const Icon = feature.icon;

  return (
    <article
      className={`hc-feature-card group flex flex-col justify-between h-full rounded-xl border border-slate-200/90 bg-white p-6 sm:p-7 ${BORDER_HOVER[feature.accent]} focus-within:ring-2 focus-within:ring-violet-600/40`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div
            className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 hc-ease group-hover:scale-105 ${ICON_SURFACE[feature.accent]}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="text-right text-xs text-slate-500 pt-0.5 leading-snug">
            <span className="font-mono font-semibold text-slate-400 tabular-nums">{feature.index}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
            <span>{feature.audienceLabel}</span>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <h3 className="font-display text-[18px] font-bold text-slate-950 tracking-[-0.015em] leading-snug">
            {feature.title}
          </h3>
          <p className="text-[14px] text-slate-600 leading-[1.62]">
            {feature.description}
          </p>
        </div>
      </div>

      <div className="pt-5 mt-6 border-t border-slate-100 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect(feature)}
          className={`inline-flex items-center gap-1.5 text-[13px] font-semibold min-h-[36px] transition-colors duration-150 focus-visible:outline-none focus-visible:underline ${LINK_ACCENT[feature.accent]}`}
          aria-label={`Learn more about ${feature.title}`}
        >
          <span>Learn More</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 hc-ease group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
        <span className="text-[11px] text-slate-400 truncate max-w-[140px] text-right">
          {feature.destinationLabel}
        </span>
      </div>
    </article>
  );
}

interface FeaturesSectionProps {
  onNavigate: (route: PublicRoute, categoryPreset?: TaskCategory | 'all') => void;
  user: UserAccount | null;
  showExploreButton?: boolean;
  showSearch?: boolean;
  id?: string;
}

export function FeaturesSection({
  onNavigate,
  user,
  showExploreButton = true,
  showSearch = false,
  id = 'features',
}: FeaturesSectionProps) {
  const [audience, setAudience] = useState<'all' | FeatureAudience>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLATFORM_FEATURES.filter((feat) => {
      if (audience !== 'all' && feat.audience !== audience) return false;
      if (!q) return true;
      return (
        feat.title.toLowerCase().includes(q) ||
        feat.description.toLowerCase().includes(q) ||
        feat.audienceLabel.toLowerCase().includes(q) ||
        feat.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [audience, query]);

  const handleSelectFeature = (feature: PlatformFeature) => {
    if (feature.requiresAuthDestination && user) {
      onNavigate('dashboard');
      return;
    }
    onNavigate(feature.route, feature.categoryPreset);
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="bg-slate-50/75 border-b border-slate-200/90"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24 space-y-11">
        {/* Section header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 border-b border-slate-200/90 pb-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-violet-700 tracking-wide">
              Platform features · Help AI Learn. Get Paid.
            </p>
            <h2
              id={`${id}-heading`}
              className="font-display text-3xl sm:text-[40px] font-bold text-slate-950 leading-[1.12] tracking-[-0.025em] text-balance"
            >
              Everything You Need to Work, Earn and Connect
            </h2>
            <p className="text-[15px] sm:text-[16px] text-slate-600 leading-[1.65] max-w-[60ch]">
              HumanConnect brings together remote jobs, AI training projects, freelance opportunities and global companies on one platform.
            </p>
          </div>

          {showExploreButton && (
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-[#0B1426] via-blue-700 to-violet-700 rounded-md hover:opacity-95 transition-opacity duration-150 min-h-[46px] whitespace-nowrap shrink-0 self-start lg:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
            >
              Explore All Features
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Interactive filters & optional search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            role="group"
            aria-label="Filter platform features by audience"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/75 rounded-lg self-start"
          >
            {AUDIENCE_FILTERS.map((item) => {
              const active = audience === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAudience(item.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap min-h-[38px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                    active
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {showSearch ? (
            <div className="relative w-full md:w-72 shrink-0">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search features (e.g. voice, pay)"
                aria-label="Search HumanConnect features"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
              />
            </div>
          ) : (
            <p className="text-xs text-slate-500 font-medium tabular-nums">
              Showing {filtered.length} of {PLATFORM_FEATURES.length} capabilities
            </p>
          )}
        </div>

        {/* 12 Feature Cards Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
            <p className="font-display font-bold text-slate-950">No features match your search</p>
            <p className="text-sm text-slate-500">
              Try a broader term like voice, translation, payment, or remote jobs.
            </p>
            <button
              type="button"
              onClick={() => {
                setAudience('all');
                setQuery('');
              }}
              className="mt-1 inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filtered.map((feature) => (
              <FeatureCard
                key={feature.id}
                feature={feature}
                onSelect={handleSelectFeature}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

interface FeaturesPageProps {
  onNavigate: (route: PublicRoute, categoryPreset?: TaskCategory | 'all') => void;
  user: UserAccount | null;
}

export function FeaturesPage({ onNavigate, user }: FeaturesPageProps) {
  return (
    <div>
      {/* Branded Navy Header Band */}
      <section className="hc-navy-grid text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8 space-y-5">
            <p className="text-xs font-semibold text-violet-300 tracking-wide">
              HumanConnect platform overview · 12 core capabilities
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.6rem)] font-bold leading-[1.08] tracking-[-0.03em] text-balance">
              Everything You Need to Work, Earn and Connect
            </h1>
            <p className="text-[16px] text-slate-300 max-w-[60ch] leading-[1.68]">
              HumanConnect brings together remote jobs, AI training projects, voice recording, translation, freelance opportunities, and verified global companies on one mobile-friendly platform.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'register-worker')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-slate-950 bg-white rounded-md hover:bg-blue-50 transition-colors min-h-[46px] whitespace-nowrap"
              >
                {user ? 'Open Workspace' : 'Start Contributing'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'register-company')}
                className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold text-white border border-slate-500/80 rounded-md hover:border-white hover:bg-white/5 transition-colors min-h-[46px] whitespace-nowrap"
              >
                Register Your Company
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex lg:justify-end">
            <div className="bg-white rounded-xl p-6 sm:p-7 max-w-xs w-full text-center hc-frame-shadow space-y-3">
              <img
                src="/assets/aistudio/file_000000009e70920e9dab1b7e7b839937_ff9afdfc.png"
                alt="HumanConnect — Help AI Learn. Get Paid."
                className="h-24 w-auto mx-auto object-contain"
              />
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-600 font-medium">
                Remote work &amp; AI contribution marketplace
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full Interactive 12-Feature Directory with Search */}
      <FeaturesSection
        id="all-features"
        onNavigate={onNavigate}
        user={user}
        showExploreButton={false}
        showSearch={true}
      />

      {/* Role Summary Band */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-blue-700 tracking-wide">Built for every participant</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 tracking-[-0.025em]">
            One connected workflow across roles
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 border-t border-slate-200 pt-10">
          {[
            {
              num: '01',
              title: 'Contributors & Freelancers',
              desc: 'Build a verified language and skills profile, browse remote jobs and AI tasks from mobile or desktop, track approved earnings, and request bank payouts.',
              cta: 'Explore Open Tasks',
              target: 'categories' as PublicRoute,
            },
            {
              num: '02',
              title: 'AI Companies & Research Labs',
              desc: 'Register your organisation, verify your business profile, publish multilingual voice, translation, or evaluation tasks, and review submissions with clear audit records.',
              cta: 'Register Company',
              target: 'register-company' as PublicRoute,
            },
            {
              num: '03',
              title: 'Moderation & Trust Controls',
              desc: 'Employer verification, project moderation, consent logging, and Stripe-backed USD ledgers help prevent fake job listings and keep payments accountable.',
              cta: 'Read How It Works',
              target: 'how-it-works' as PublicRoute,
            },
          ].map((col) => (
            <div key={col.num} className="flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <div className="font-mono text-xs font-semibold text-violet-700 tabular-nums">
                  {col.num}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950 tracking-tight">
                  {col.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{col.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(col.target)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-violet-700 transition-colors self-start"
              >
                {col.cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
