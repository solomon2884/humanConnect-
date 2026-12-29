import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, FileCheck2, LockKeyhole, Scale, Search } from 'lucide-react';
import {
  CATEGORY_GROUPS,
  CATEGORY_MAP,
  TASK_CATEGORIES,
  formatMoney,
  formatShortDate,
  type CategoryGroup,
  type PlatformConfig,
  type TaskCategory,
  type TaskItem,
  type UserAccount,
} from '../types.ts';
import type { PublicRoute } from './Navbar.tsx';
import { ImageWithFallback } from './ImageWithFallback.tsx';
import { FeaturesPage, FeaturesSection } from './FeaturesSection.tsx';
import { apiRequest } from '../lib/api.ts';

interface PublicPagesProps {
  route: PublicRoute;
  onNavigate: (route: PublicRoute, categoryPreset?: TaskCategory | 'all') => void;
  tasks: TaskItem[];
  config: PlatformConfig | null;
  user: UserAccount | null;
  initialCategory?: TaskCategory | 'all';
}

export function PublicPages({
  route,
  onNavigate,
  tasks,
  config,
  user,
  initialCategory = 'all',
}: PublicPagesProps) {
  if (route === 'features') return <FeaturesPage onNavigate={onNavigate} user={user} />;
  if (route === 'how-it-works') return <HowItWorksView onNavigate={onNavigate} />;
  if (route === 'categories') {
    return (
      <CategoriesView
        tasks={tasks}
        onNavigate={onNavigate}
        initialCategory={initialCategory}
      />
    );
  }
  if (route === 'pricing') return <PricingView config={config} onNavigate={onNavigate} />;
  if (route === 'contact') return <ContactView />;
  if (route === 'privacy') return <LegalView kind="privacy" />;
  if (route === 'terms') return <LegalView kind="terms" />;
  return <LandingView tasks={tasks} onNavigate={onNavigate} config={config} user={user} />;
}

function LandingView({
  tasks,
  onNavigate,
  config,
  user,
}: {
  tasks: TaskItem[];
  onNavigate: (route: PublicRoute, categoryPreset?: TaskCategory | 'all') => void;
  config: PlatformConfig | null;
  user: UserAccount | null;
}) {
  const [previewGroup, setPreviewGroup] = useState<'all' | CategoryGroup>('all');
  const feePercent = config ? (config.platformFeeBps / 100).toFixed(0) : '10';

  const previewTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (previewGroup === 'all') return true;
        return CATEGORY_MAP[t.category]?.group === previewGroup;
      })
      .slice(0, 5);
  }, [tasks, previewGroup]);

  return (
    <div>
      {/* Executive Architectural Hero */}
      <section className="hc-navy-grid text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-12 lg:pt-22 lg:pb-18 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-[13px] font-medium text-violet-300 tracking-[0.02em]">
              Global remote work &amp; AI contribution marketplace
            </p>
            <h1 className="font-display text-[clamp(2.55rem,4.7vw,4.15rem)] font-bold leading-[1.04] tracking-[-0.035em] text-balance">
              Help AI Learn. Get Paid.
            </h1>
            <p className="text-[16px] sm:text-[17px] text-slate-300 max-w-[54ch] leading-[1.68]">
              HumanConnect connects AI companies, research labs, and global teams with skilled contributors worldwide for voice data, multilingual translation, evaluation, and testing.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('register-worker')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 rounded-md hover:from-blue-500 hover:to-violet-500 transition-colors duration-150 hc-ease min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071021]"
              >
                Start Contributing
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register-company')}
                className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold text-white border border-slate-500/90 rounded-md hover:border-white hover:bg-white/5 transition-colors duration-150 hc-ease min-h-[46px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                Hire Contributors
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300/90 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                Free for contributors
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                Verified company projects
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                Stripe USD payouts
              </span>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[300px] lg:min-h-[430px] rounded-xl overflow-hidden border border-slate-700/80 hc-frame-shadow">
              <ImageWithFallback
                src="/src/assets/images/hero_human_ai_1798461209318.jpg"
                alt="International linguists collaborating on speech waveforms and multilingual text inside a modern studio"
                className="w-full h-full object-cover"
                fallbackLabel="HumanConnect Research Studio"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-6 pt-16">
                <div className="text-xs text-violet-200 font-medium">Global Contributor Network</div>
                <div className="text-sm text-white/95 font-medium mt-1">
                  Structured human language data, audio QA, and safety evaluations
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column foundation strip with crisp vertical dividers */}
        <div className="border-t border-slate-800/90 bg-slate-950/55">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/80">
            {[
              { metric: '12', label: 'Marketplace & workflow capabilities' },
              { metric: String(TASK_CATEGORIES.length), label: 'Job & AI contribution categories' },
              { metric: 'Stripe USD', label: 'Verified checkout & double-entry ledger' },
              { metric: `${feePercent}%`, label: 'Transparent company service fee' },
            ].map((item, idx) => (
              <div
                key={item.label}
                className={`py-7 ${idx % 2 === 1 ? 'pl-6 lg:pl-8' : ''} ${idx > 0 ? 'lg:pl-8' : ''} pr-4`}
              >
                <div className="font-mono text-2xl font-semibold text-white tabular-nums tracking-tight">
                  {item.metric}
                </div>
                <div className="text-xs text-slate-400 mt-1">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Language Coverage Strip */}
      <section className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="text-xs font-semibold text-slate-500 tracking-wide whitespace-nowrap">
            Core language coverage
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-slate-800">
            <span>English</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Spanish</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>French</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Arabic</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Portuguese</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Hindi</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Mandarin</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>Swahili</span>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <span>100+ languages</span>
          </div>
        </div>
      </section>

      {/* Dual-Audience Showcase: Built for Workers & Companies */}
      <section aria-labelledby="audiences-heading" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24 space-y-11">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-blue-700 tracking-wide">Two-sided marketplace</p>
            <h2
              id="audiences-heading"
              className="font-display text-3xl sm:text-[38px] font-bold text-slate-950 leading-[1.12] tracking-[-0.025em] text-balance"
            >
              Built to work equally well for contributors and hiring teams
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="text-sm font-semibold text-violet-700 hover:text-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            Preview DEMO workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 items-stretch">
          {/* For Workers */}
          <article className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col hc-soft-shadow group">
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
              <ImageWithFallback
                src="/src/assets/images/worker_mobile_remote_1798468951731.jpg"
                alt="Remote contributor smiling while recording voice tasks on a smartphone and laptop"
                className="w-full h-full object-cover object-top transition-transform duration-500 hc-ease group-hover:scale-[1.02]"
                fallbackLabel="For Workers & Freelancers"
              />
            </div>
            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-blue-700">For Workers &amp; Freelancers</div>
                <h3 className="font-display text-2xl font-bold text-slate-950 tracking-[-0.02em] leading-snug">
                  Turn your language skills into flexible remote income
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  {[
                    'Free to register with zero bidding fees or hidden charges',
                    'Complete voice, translation, and AI review tasks from phone or laptop',
                    'See clear pay, currency, deadline, and consent terms before starting',
                    'Track approved earnings and request reviewed bank withdrawals',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('register-worker')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors min-h-[44px] whitespace-nowrap"
                >
                  Create Worker Account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="text-sm font-semibold text-slate-700 hover:text-blue-700 transition-colors whitespace-nowrap"
                >
                  Browse open tasks
                </button>
              </div>
            </div>
          </article>

          {/* For Companies */}
          <article className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col hc-soft-shadow group">
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
              <ImageWithFallback
                src="/src/assets/images/company_enterprise_team_1798468951384.jpg"
                alt="Global AI product and research team collaborating around multilingual evaluation results"
                className="w-full h-full object-cover transition-transform duration-500 hc-ease group-hover:scale-[1.02]"
                fallbackLabel="For AI Companies & Research Labs"
              />
            </div>
            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-violet-700">For AI Companies &amp; Research Teams</div>
                <h3 className="font-display text-2xl font-bold text-slate-950 tracking-[-0.02em] leading-snug">
                  Source authentic, consent-logged data from verified talent
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  {[
                    'Reach verified native speakers and remote specialists across 100+ countries',
                    'Define instructions, eligibility criteria, deadlines, and rubrics upfront',
                    'Fund projects in USD via Stripe Checkout with full ledger records',
                    'Approve, request revisions, or reject submissions with full audit logs',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('register-company')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 rounded-md hover:opacity-95 transition-opacity min-h-[44px] whitespace-nowrap"
                >
                  Register Company
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('pricing')}
                  className="text-sm font-semibold text-slate-700 hover:text-violet-700 transition-colors whitespace-nowrap"
                >
                  View pricing &amp; fees
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Main 12-Feature Platform Showcase */}
      <FeaturesSection
        id="features"
        onNavigate={onNavigate}
        user={user}
        showExploreButton={true}
      />

      {/* Task Categories Asymmetric Editorial Showcase */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-24 space-y-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-7">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-blue-700 tracking-wide">Marketplace disciplines</p>
            <h2 className="font-display text-3xl sm:text-[40px] font-bold text-slate-950 leading-[1.12] tracking-[-0.025em] text-balance">
              Purpose-built for authentic language data and rigorous AI testing
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-sm font-semibold text-slate-950 hover:text-blue-700 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            Explore all {TASK_CATEGORIES.length} categories
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Two flagship visual verticals */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <article className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col hc-soft-shadow group">
            <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
              <ImageWithFallback
                src="/src/assets/images/category_voice_studio_1798461208781.jpg"
                alt="Voice contributor recording clear audio in a quiet acoustic studio"
                className="w-full h-full object-cover transition-transform duration-500 hc-ease group-hover:scale-[1.02]"
                fallbackLabel="Multilingual Voice Recording"
              />
            </div>
            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="text-xs text-slate-500 font-medium">
                  <span>Speech Collection</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">$3 – $15 typical DEMO range</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
                  Multilingual Voice Recording
                </h3>
                <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                  Record natural scripts and everyday banking, transport, and conversational prompts directly from mobile or desktop browsers under explicit voice-data consent records.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>WAV, MP3, M4A, WebM · Max 25 MB</span>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="font-semibold text-blue-700 hover:text-blue-900"
                >
                  View sample tasks
                </button>
              </div>
            </div>
          </article>

          <article className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col hc-soft-shadow group">
            <div className="aspect-[16/11] w-full overflow-hidden bg-slate-100">
              <ImageWithFallback
                src="/src/assets/images/category_translation_desk_1798461209425.jpg"
                alt="Overhead view of a linguist translating multilingual documents on a laptop"
                className="w-full h-full object-cover transition-transform duration-500 hc-ease group-hover:scale-[1.02]"
                fallbackLabel="Multilingual Translation & Localization"
              />
            </div>
            <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="text-xs text-slate-500 font-medium">
                  <span>Localization</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">$5 – $20 typical DEMO range</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
                  Multilingual Translation &amp; Localization
                </h3>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Preserve tone marks, idioms, and domain-accurate terminology across fintech, health, and civic communication datasets.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Diacritic &amp; register review</span>
                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="font-semibold text-blue-700 hover:text-blue-900"
                >
                  View sample tasks
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Preview of additional disciplines (with link to full 16-category directory) */}
        <div className="border-t border-slate-200 divide-y divide-slate-200">
          {TASK_CATEGORIES.slice(2, 10).map((cat, idx) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigate('categories', cat.id)}
              className="w-full text-left py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-baseline hover:bg-slate-50/80 -mx-4 px-4 rounded-lg transition-colors"
            >
              <div className="md:col-span-1 font-mono text-xs text-slate-400 tabular-nums">
                {String(idx + 3).padStart(2, '0')}
              </div>
              <h3 className="md:col-span-3 font-display text-lg font-bold text-slate-950 tracking-tight">
                {cat.label}
              </h3>
              <p className="md:col-span-5 text-sm text-slate-600 leading-relaxed">{cat.description}</p>
              <div className="md:col-span-3 md:text-right font-mono text-xs text-slate-500 tabular-nums">
                {cat.typicalPayUSD} · {cat.typicalMinutes}
              </div>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-4 pt-1">
          <p className="text-xs text-slate-500">
            Plus {Math.max(0, TASK_CATEGORIES.length - 10)} more remote operations, content, QA, and support categories companies can post.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="text-sm font-semibold text-violet-700 hover:text-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            View all {TASK_CATEGORIES.length} categories
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Interactive DEMO Task Preview */}
      <section className="bg-slate-50 border-y border-slate-200 py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-blue-700 tracking-wide">
                Live preview · Clearly labeled DEMO listings
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 tracking-[-0.025em]">
                Inspect open contribution tasks
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
              {[
                { id: 'all', label: 'All' },
                ...CATEGORY_GROUPS.map((g) => ({ id: g.id, label: g.label })),
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreviewGroup(item.id as typeof previewGroup)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    previewGroup === item.id
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto hc-soft-shadow">
            <table className="w-full text-left text-sm min-w-[760px]">
              <thead className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50/90">
                <tr>
                  <th className="py-4 px-6 font-semibold">Task &amp; Organisation</th>
                  <th className="py-4 px-4 font-semibold">Category</th>
                  <th className="py-4 px-4 font-semibold">Duration</th>
                  <th className="py-4 px-4 font-semibold">Capacity</th>
                  <th className="py-4 px-6 font-semibold text-right">Compensation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {previewTasks.map((task) => (
                  <tr
                    key={task.id}
                    onClick={() => onNavigate('login')}
                    className="hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <td className="py-5 px-6">
                      <div className="font-semibold text-slate-950">{task.title}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {task.companyName} · Due {formatShortDate(task.deadline)} · {task.requiredLanguages.join(', ')}
                        {task.isDemo ? ' · DEMO' : ''}
                      </div>
                    </td>
                    <td className="py-5 px-4 text-slate-700 text-xs whitespace-nowrap font-medium">
                      {CATEGORY_MAP[task.category]?.shortLabel}
                    </td>
                    <td className="py-5 px-4 text-slate-600 font-mono text-xs tabular-nums whitespace-nowrap">
                      {task.estimatedMinutes} min
                    </td>
                    <td className="py-5 px-4 text-slate-600 font-mono text-xs tabular-nums whitespace-nowrap">
                      {task.capacity - task.claimedCount} / {task.capacity} left
                    </td>
                    <td className="py-5 px-6 text-right font-mono font-bold text-slate-950 tabular-nums whitespace-nowrap">
                      {formatMoney(task.payAmountMinor, task.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm">
            <p className="text-slate-600">
              Select any task row or open a DEMO workspace to test claiming, voice recording, review, and ledger updates.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap self-start sm:self-auto"
            >
              Launch DEMO Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Workflow & Verification Split */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-24 grid grid-cols-1 lg:grid-cols-12 gap-14 items-stretch">
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 hc-soft-shadow min-h-[300px]">
          <ImageWithFallback
            src="/src/assets/images/company_research_lab_1798461209991.jpg"
            alt="Two researchers reviewing multilingual evaluation quality dashboards inside a modern office"
            className="w-full h-full object-cover"
            fallbackLabel="Company Research Console"
          />
        </div>

        <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-blue-700 tracking-wide">Operational discipline</p>
            <h2 className="font-display text-3xl sm:text-[38px] font-bold text-slate-950 leading-[1.12] tracking-[-0.025em] text-balance">
              From project brief to double-entry payout record
            </h2>
            <p className="text-[15px] text-slate-600 leading-relaxed max-w-xl">
              HumanConnect never credits worker earnings merely because a browser submits a form. Every balance transition is mediated server-side with audit logs and human accountability.
            </p>
          </div>

          <ol className="divide-y divide-slate-200 border-y border-slate-200">
            {[
              {
                num: '01',
                role: 'Company',
                title: 'Draft, fund & verify before publishing',
                copy: 'Create structured projects with clear rubrics, fund through verified server-side payment orders, and pass organisation verification.',
              },
              {
                num: '02',
                role: 'Contributor',
                title: 'Atomic eligibility, consent & submission',
                copy: 'Accept explicit data-usage consent before claiming a bounded slot. Submit mobile voice recordings, translations, or evaluations.',
              },
              {
                num: '03',
                role: 'Ledger & Admin',
                title: 'Human review, disputes & manual bank payout',
                copy: 'Approved work posts balanced debit/credit entries to worker payable and platform fee accounts. Rejections carry reasons and dispute rights.',
              },
            ].map((step) => (
              <li key={step.num} className="py-5 grid grid-cols-12 gap-4 items-baseline">
                <span className="col-span-2 sm:col-span-1 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {step.num}
                </span>
                <div className="col-span-10 sm:col-span-11 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold text-slate-950">{step.title}</span>
                    <span className="text-xs text-slate-400">{step.role}</span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.copy}</p>
                </div>
              </li>
            ))}
          </ol>

          <div>
            <button
              type="button"
              onClick={() => onNavigate('how-it-works')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              Read complete workflow documentation
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Band for Workers & Companies */}
      <FaqSection feePercent={feePercent} />

      {/* Institutional Trust & Security Band */}
      <section className="hc-navy-grid text-white py-20 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-violet-300 tracking-wide">Governance &amp; security</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-balance">
              Engineered for auditability and contributor trust
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-slate-800 pt-10">
            {[
              {
                icon: LockKeyhole,
                title: 'Role-Enforced Access',
                desc: 'Public registration is restricted strictly to Worker and Company roles. Administrative access is server-provisioned and default-deny rules isolate private submissions.',
              },
              {
                icon: FileCheck2,
                title: 'Consent-First Data Handling',
                desc: 'Immutable consent records accompany every task claim. Private audio clips are never sent to AI services without explicit human opt-in and clear purpose.',
              },
              {
                icon: Scale,
                title: 'Auditable Payment Controls',
                desc: 'Idempotency keys, signed webhook verification, and separated real vs. DEMO ledgers prevent duplicate credits, overdraft withdrawals, or mixed balances.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-3">
                  <Icon className="h-5 w-5 text-violet-300" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion Band */}
      <section className="bg-white py-20 sm:py-24 border-t border-slate-200 px-5 sm:px-8">
        <div className="max-w-5xl mx-auto rounded-2xl hc-navy-grid border border-slate-800 px-6 py-14 sm:px-14 sm:py-18 text-center text-white space-y-6 hc-frame-shadow">
          <p className="text-xs font-semibold text-violet-300 tracking-wide">Help AI Learn. Get Paid.</p>
          <h2 className="font-display text-3xl sm:text-[42px] font-bold leading-[1.1] tracking-[-0.03em] text-balance max-w-3xl mx-auto">
            Ready to contribute skills or build better language AI?
          </h2>
          <p className="text-[15px] sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Join free as a contributor to discover voice, translation, and AI evaluation tasks, or register your organisation to launch verified projects with global talent.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('register-worker')}
              className="px-7 py-3.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 rounded-md hover:from-blue-500 hover:to-violet-500 transition-colors min-h-[46px]"
            >
              Join as Worker
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register-company')}
              className="px-7 py-3.5 text-sm font-semibold text-slate-950 bg-white rounded-md hover:bg-blue-50 transition-colors min-h-[46px]"
            >
              Register as Company
            </button>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 transition-colors"
            >
              Or sign in to explore an isolated DEMO workspace
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function FaqSection({ feePercent }: { feePercent: string }) {
  const [audience, setAudience] = useState<'workers' | 'companies'>('workers');
  const [openIndex, setOpenIndex] = useState<number>(0);

  const items =
    audience === 'workers'
      ? [
          {
            q: 'Is it free to join HumanConnect as a worker?',
            a: 'Yes. Registration, browsing open projects, and submitting applications are completely free with no bidding fees.',
          },
          {
            q: 'Can I complete tasks using my Android phone or iPhone?',
            a: 'Yes. Task discovery, voice recording uploads, translations, evaluations, and earnings tracking are designed to work smoothly across phones, tablets, and computers.',
          },
          {
            q: 'How and when do I get paid?',
            a: 'Approved submissions credit your USD payable balance after human review. Once you reach the minimum threshold, you can submit a withdrawal request for review.',
          },
          {
            q: 'What if my submission is rejected?',
            a: 'Every rejection requires a clear written reason from the reviewer. If you believe the decision is unfair, you can open a formal dispute directly from your dashboard.',
          },
        ]
      : [
          {
            q: 'Can companies register and set up projects right away?',
            a: 'Yes. Organisations can register immediately, build their profile, upload verification documents, and draft projects. Admin verification and funding checks apply before live publication.',
          },
          {
            q: 'Which languages and disciplines are supported?',
            a: 'HumanConnect supports worldwide languages including English, Spanish, French, Arabic, Portuguese, Hindi, Mandarin, Swahili, and more across voice recording, translation, transcription, AI evaluation, QA testing, and remote operations.',
          },
          {
            q: 'How does pricing and project funding work?',
            a: `HumanConnect uses a transparent ${feePercent}% configurable platform service fee. Project budgets are funded in USD via Stripe Checkout and tracked inside separated double-entry ledgers.`,
          },
          {
            q: 'How do you protect data consent and quality?',
            a: 'Contributors explicitly accept data-usage consent before claiming any task. Private audio is never sent to AI tools without opt-in, and every submission goes through human approve, revise, or reject review.',
          },
        ];

  return (
    <section aria-labelledby="faq-heading" className="bg-slate-50/75 border-t border-slate-200 py-20 sm:py-24">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-blue-700 tracking-wide">Common questions</p>
            <h2
              id="faq-heading"
              className="font-display text-3xl font-bold text-slate-950 tracking-[-0.025em]"
            >
              Clear answers before you join
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter FAQ by audience"
            className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg self-start"
          >
            <button
              type="button"
              aria-pressed={audience === 'workers'}
              onClick={() => {
                setAudience('workers');
                setOpenIndex(0);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                audience === 'workers' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              For Workers
            </button>
            <button
              type="button"
              aria-pressed={audience === 'companies'}
              onClick={() => {
                setAudience('companies');
                setOpenIndex(0);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                audience === 'companies' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              For Companies
            </button>
          </div>
        </div>

        <div className="border-y border-slate-200 divide-y divide-slate-200 bg-white rounded-xl px-6 sm:px-8 hc-soft-shadow">
          {items.map((item, idx) => {
            const expanded = openIndex === idx;
            return (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenIndex(expanded ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 rounded-sm py-1"
                >
                  <span className="font-display text-[16px] font-bold text-slate-950 leading-snug">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 shrink-0 transition-transform duration-200 hc-ease ${
                      expanded ? 'rotate-180 text-violet-700' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {expanded && (
                  <p className="text-sm text-slate-600 leading-relaxed pt-3 pr-8">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PageHeaderBand({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <div className="bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16 space-y-3">
        <p className="text-xs font-semibold text-blue-700 tracking-wide">{eyebrow}</p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-slate-950 tracking-[-0.03em] max-w-3xl text-balance">
          {title}
        </h1>
        <p className="text-base text-slate-600 max-w-2xl leading-relaxed">{subtitle}</p>
      </div>
    </div>
  );
}

function HowItWorksView({ onNavigate }: { onNavigate: (route: PublicRoute) => void }) {
  return (
    <div>
      <PageHeaderBand
        eyebrow="How HumanConnect works"
        title="Transparent workflow from project brief to audited payout"
        subtitle="Every state transition — verification, task claiming, consent capture, review decisions, and payout review — is enforced server-side with audit logging."
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="space-y-6 border-t-2 border-slate-950 pt-7">
          <h2 className="font-display text-2xl font-bold text-slate-950">For Contributors</h2>
          {[
            ['Create profile & languages', 'List any languages you speak or write, your skills, and your country from anywhere in the world.'],
            ['Pass qualification checks', 'Complete short qualification assessments to unlock audio and evaluation projects.'],
            ['Accept consent & claim slot', 'Review pay, currency, deadline, review criteria, and data-usage consent before atomically claiming a task.'],
            ['Submit evidence & revisions', 'Record clear audio on mobile or submit structured translations and evaluations. Revise work if requested.'],
            ['Track ledger & withdraw', 'Approved submissions post net payable balances. Request manual admin-reviewed bank payouts once above the minimum threshold.'],
          ].map(([title, desc], i) => (
            <div key={title} className="space-y-1 pb-4 border-b border-slate-100 last:border-0">
              <div className="text-sm font-semibold text-slate-950">
                <span className="font-mono text-blue-700 mr-2 tabular-nums">0{i + 1}.</span>
                {title}
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('register-worker')}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors"
          >
            Create Worker Account
          </button>
        </div>

        <div className="space-y-6 border-t-2 border-blue-700 pt-7">
          <h2 className="font-display text-2xl font-bold text-slate-950">For AI Companies &amp; Research Teams</h2>
          {[
            ['Verify organisation profile', 'Provide organisation details, registration reference, and billing currency for admin verification.'],
            ['Draft project & rubric', 'Set clear instructions, language/country eligibility, reward per task, contributor count, deadline, and consent text.'],
            ['Fund via Stripe Checkout', 'Create a server-side USD payment order via Stripe. Orders verify via signed webhooks and idempotency keys.'],
            ['Review submissions fairly', 'Approve, request revision, or reject with an explicit human reason. Workers may formally dispute rejections.'],
            ['Audit invoices & analytics', 'Track completion rates, payment orders, and ledger records across all published projects.'],
          ].map(([title, desc], i) => (
            <div key={title} className="space-y-1 pb-4 border-b border-slate-100 last:border-0">
              <div className="text-sm font-semibold text-slate-950">
                <span className="font-mono text-blue-700 mr-2 tabular-nums">0{i + 1}.</span>
                {title}
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('register-company')}
            className="px-6 py-3 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
          >
            Create Company Account
          </button>
        </div>
      </div>
    </div>
  );
}

function CategoriesView({
  tasks,
  onNavigate,
  initialCategory = 'all',
}: {
  tasks: TaskItem[];
  onNavigate: (route: PublicRoute, categoryPreset?: TaskCategory | 'all') => void;
  initialCategory?: TaskCategory | 'all';
}) {
  const [selectedGroup, setSelectedGroup] = useState<'all' | CategoryGroup>('all');
  const [selectedCategory, setSelectedCategory] = useState<TaskCategory | 'all'>(initialCategory);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setSelectedCategory(initialCategory);
    setSelectedGroup(initialCategory === 'all' ? 'all' : (CATEGORY_MAP[initialCategory]?.group ?? 'all'));
  }, [initialCategory]);

  const visibleCategories = useMemo(() => {
    if (selectedGroup === 'all') return TASK_CATEGORIES;
    return TASK_CATEGORIES.filter((c) => c.group === selectedGroup);
  }, [selectedGroup]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (selectedGroup !== 'all' && CATEGORY_MAP[t.category]?.group !== selectedGroup) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.requiredLanguages.some((l) => l.toLowerCase().includes(q)) ||
          (CATEGORY_MAP[t.category]?.label.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [tasks, selectedCategory, selectedGroup, search]);

  return (
    <div>
      <PageHeaderBand
        eyebrow={`All ${TASK_CATEGORIES.length} job & AI categories · Sample DEMO catalog`}
        title="Explore HumanConnect disciplines"
        subtitle="Companies can publish projects across speech, language, AI data, and remote operations. Every listing states compensation, currency, time estimate, eligibility, consent, and review criteria upfront."
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 space-y-10">
        {/* Group tabs + search */}
        <div className="space-y-4 border-b border-slate-200 pb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="group"
              aria-label="Filter categories by group"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            >
              <button
                type="button"
                aria-pressed={selectedGroup === 'all'}
                onClick={() => {
                  setSelectedGroup('all');
                  setSelectedCategory('all');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                  selectedGroup === 'all' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                All Groups ({TASK_CATEGORIES.length})
              </button>
              {CATEGORY_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={selectedGroup === g.id}
                  onClick={() => {
                    setSelectedGroup(g.id);
                    setSelectedCategory('all');
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                    selectedGroup === g.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category, language, or task..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                selectedCategory === 'all' ? 'bg-[#0B1426] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All in view
            </button>
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                  selectedCategory === c.id ? 'bg-[#0B1426] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Full directory of categories companies can post */}
        {selectedCategory === 'all' && !search.trim() && (
          <section aria-labelledby="category-directory-heading" className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <h2 id="category-directory-heading" className="font-display text-lg font-bold text-slate-950">
                Available company job categories ({visibleCategories.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('register-company')}
                className="text-xs font-semibold text-violet-700 hover:text-blue-700 whitespace-nowrap"
              >
                Post a project in any category
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className="text-left rounded-lg border border-slate-200 bg-white p-4 hover:border-violet-400 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-blue-700">
                      {CATEGORY_GROUPS.find((g) => g.id === cat.group)?.label}
                    </div>
                    <div className="font-display text-sm font-bold text-slate-950 leading-snug">{cat.shortLabel}</div>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{cat.description}</p>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums pt-2 border-t border-slate-100">
                    {cat.typicalPayUSD} · {cat.typicalMinutes}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {filtered.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-12 text-center space-y-3 bg-white">
            <p className="font-semibold text-slate-900">
              {selectedCategory !== 'all'
                ? `No open DEMO listings in ${CATEGORY_MAP[selectedCategory]?.label} yet`
                : 'No tasks match your current filters'}
            </p>
            <p className="text-sm text-slate-500 max-w-lg mx-auto">
              Companies can create and publish new projects in this category directly from the Company Console.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedGroup('all');
                  setSearch('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Show all tasks
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register-company')}
                className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#0B1426] via-blue-700 to-violet-700 rounded-md hover:opacity-95"
              >
                Post a Project
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((task) => (
              <article key={task.id} className="border border-slate-200 rounded-xl p-7 bg-white flex flex-col justify-between gap-6 hc-soft-shadow">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>{CATEGORY_MAP[task.category]?.shortLabel} · {task.requiredLanguages.join(', ')}</span>
                    <span className="font-mono font-bold text-slate-950 text-base tabular-nums whitespace-nowrap">
                      {formatMoney(task.payAmountMinor, task.currency)}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-950 leading-snug">{task.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{task.summary}</p>
                  <div className="text-xs text-slate-500 space-y-1 pt-3 border-t border-slate-100">
                    <div>Eligibility: {task.eligibility}</div>
                    <div className="font-mono tabular-nums">
                      {task.estimatedMinutes} min · Due {formatShortDate(task.deadline)} · {task.capacity - task.claimedCount} slots open
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500">{task.companyName}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    Sign in to claim
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PricingView({
  config,
  onNavigate,
}: {
  config: PlatformConfig | null;
  onNavigate: (route: PublicRoute) => void;
}) {
  const feePct = config ? (config.platformFeeBps / 100).toFixed(1) : '10.0';
  const minUSD = config ? formatMoney(config.minWithdrawalUSDMinor, 'USD') : '$25';

  return (
    <div>
      <PageHeaderBand
        eyebrow="Transparent economics"
        title="Straightforward USD pricing powered by Stripe"
        subtitle="HumanConnect separates company project funding, platform fees, worker payable balances, refunds, and withdrawals inside an auditable double-entry ledger."
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          <div className="border border-slate-200 rounded-xl p-7 space-y-6 bg-white flex flex-col">
            <div>
              <div className="text-xs font-semibold text-slate-500">For contributors</div>
              <h2 className="font-display text-xl font-bold text-slate-950 mt-1">Worker Account</h2>
            </div>
            <div className="font-mono text-4xl font-bold text-slate-950 tabular-nums">Free</div>
            <ul className="space-y-3 text-sm text-slate-600 flex-1">
              {[
                'No registration or bidding fee',
                `Minimum payout: ${minUSD}`,
                'Manual admin-reviewed bank transfer payouts',
                'Right to dispute rejected submissions',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('register-worker')}
              className="w-full py-3 text-sm font-semibold text-slate-950 border border-slate-300 rounded-md hover:border-slate-950 transition-colors"
            >
              Join as Worker
            </button>
          </div>

          <div className="border-2 border-[#0B1426] rounded-xl p-7 space-y-6 bg-white flex flex-col hc-soft-shadow">
            <div>
              <div className="text-xs font-semibold text-blue-700">For research teams</div>
              <h2 className="font-display text-xl font-bold text-slate-950 mt-1">Pay-Per-Project</h2>
            </div>
            <div className="font-mono text-4xl font-bold text-slate-950 tabular-nums">
              {feePct}% <span className="text-sm font-sans font-normal text-slate-500">service fee</span>
            </div>
            <ul className="space-y-3 text-sm text-slate-600 flex-1">
              {[
                'Stripe Checkout (USD) card & wallet payments',
                'Server-verified orders & idempotency keys',
                'Double-entry funding & approval journal',
                'Human review queue & revision workflow',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('register-company')}
              className="w-full py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors"
            >
              Launch a Project
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-7 space-y-6 bg-white flex flex-col">
            <div>
              <div className="text-xs font-semibold text-slate-500">For large organisations</div>
              <h2 className="font-display text-xl font-bold text-slate-950 mt-1">Custom Programs</h2>
            </div>
            <div className="font-mono text-4xl font-bold text-slate-950">Custom</div>
            <ul className="space-y-3 text-sm text-slate-600 flex-1">
              {[
                'Dedicated multi-dialect qualification flows',
                'Custom data-usage & consent policy terms',
                'USD invoicing & audit exports',
                'Dedicated moderation & support SLA',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="w-full py-3 text-sm font-semibold text-slate-950 border border-slate-300 rounded-md hover:border-slate-950 transition-colors"
            >
              Contact Sales
            </button>
          </div>
        </div>

        {/* Comparison Matrix */}
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-sm min-w-[680px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-4 px-6 font-semibold">Capability</th>
                <th className="py-4 px-4 font-semibold">Worker</th>
                <th className="py-4 px-4 font-semibold">Pay-Per-Project</th>
                <th className="py-4 px-6 font-semibold">Custom Programs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {[
                ['Server-verified ledger accounting', 'Included', 'Included', 'Included'],
                ['Stripe Checkout (USD) payment verification', '—', 'Included', 'Included'],
                ['Voice upload limit per clip', '25 MB', '25 MB', 'Configurable'],
                ['Idempotent webhook payment verification', '—', 'Included', 'Included'],
                ['Custom consent & audit exports', 'Self-export JSON', 'Order history', 'Full SLA'],
              ].map(([feature, a, b, c]) => (
                <tr key={feature}>
                  <td className="py-4 px-6 font-medium text-slate-950">{feature}</td>
                  <td className="py-4 px-4 text-xs text-slate-600">{a}</td>
                  <td className="py-4 px-4 text-xs text-slate-900 font-medium">{b}</td>
                  <td className="py-4 px-6 text-xs text-slate-600">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border border-slate-200 rounded-xl p-7 bg-slate-50 text-sm text-slate-700 space-y-2">
          <h3 className="font-semibold text-slate-950">Payment &amp; Payout Disclosure</h3>
          <p className="leading-relaxed">
            HumanConnect does not claim licensed escrow services, guaranteed earnings, or automated split settlements unless formally configured with approved payment partners. In this deployment, automatic transfers are disabled and contributor withdrawals follow a manual admin-reviewed bank transfer workflow.
          </p>
        </div>
      </div>
    </div>
  );
}

function ContactView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<'general' | 'enterprise' | 'worker_support' | 'privacy' | 'abuse'>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await apiRequest<{ ok: boolean; referenceId: string }>('/api/contact', {
        method: 'POST',
        body: { name, email, topic, message },
      });
      setStatus({ ok: true, text: `Inquiry received. Reference ID: ${res.referenceId}` });
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : 'Unable to send message.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeaderBand
        eyebrow="Contact & compliance"
        title="Get in touch with HumanConnect"
        subtitle="Reach out for enterprise dataset scoping, contributor support, privacy export requests, or abuse and misconduct reports."
      />

      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-12 gap-12">
        <div className="md:col-span-5 space-y-5">
          <div className="space-y-2 border-b border-slate-200 pb-5">
            <h2 className="font-display text-lg font-bold text-slate-950">Auditable ticket intake</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every contact submission opens a tracked operations ticket visible inside the Admin dashboard with a reference ID for follow-up.
            </p>
          </div>
          <div className="space-y-2 text-xs text-slate-500 leading-relaxed">
            <p>Never include passwords, national IDs, or full card numbers in contact messages.</p>
            <p>Signed-in contributors can also download data exports directly from Profile &amp; Settings.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="md:col-span-7 border border-slate-200 rounded-xl p-8 bg-white hc-soft-shadow space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Topic</label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value as typeof topic)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="general">General inquiry</option>
              <option value="enterprise">Company / research dataset</option>
              <option value="worker_support">Worker payout or task help</option>
              <option value="privacy">Privacy &amp; data rights</option>
              <option value="abuse">Abuse or safety report</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
            <textarea
              required
              minLength={10}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          {status && (
            <p className={`text-xs rounded-md p-3 border ${status.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
              {status.text}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Submitting...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

function LegalView({ kind }: { kind: 'privacy' | 'terms' }) {
  const isPrivacy = kind === 'privacy';
  return (
    <div>
      <PageHeaderBand
        eyebrow="Legal documentation · Policy v1.0"
        title={isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
        subtitle="Written in clear plain language governing contributor data protection, consent, and marketplace accountability."
      />
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-16 space-y-8 text-[15px] text-slate-700 leading-relaxed">
        {isPrivacy ? (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">1. Data Minimization &amp; Consent</h2>
              <p>HumanConnect collects only account details, language qualifications, consent records, and task submissions necessary to operate the marketplace. Voice recordings are restricted to private storage paths accessible only to the contributor, the contracting organisation, and authorized reviewers.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">2. Optional AI Processing</h2>
              <p>We never send private voice recordings or transcripts to Gemini AI without your explicit opt-in consent and stated purpose. AI-generated outputs are labeled for human review and never used to silently modify submissions or approve payments.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">3. Payment &amp; Bank Details</h2>
              <p>HumanConnect never stores card numbers or CVVs. For bank payout requests, only the bank name, account name, and last 4 digits are displayed in application views.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">4. Export &amp; Deletion Rights</h2>
              <p>Signed-in contributors and organisations can download a JSON export of their records or submit an account deletion request from Account Settings.</p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">1. Marketplace Roles &amp; Verification</h2>
              <p>Users register strictly as Worker or Company accounts. Admin privileges are provisioned exclusively server-side. Companies must submit accurate verification records before publishing live non-demo tasks.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">2. Reviews, Disputes &amp; Compensation</h2>
              <p>Submitting work does not automatically release funds. Payable ledger balances accrue only after human review approval. Rejected submissions include a stated reason and may be formally disputed by the contributor.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">3. Demo &amp; Sandbox Isolation</h2>
              <p>Records marked DEMO use isolated sandbox balances and cannot be redeemed for cash or mixed with live payment transactions.</p>
            </section>
            <section className="space-y-2">
              <h2 className="font-display text-xl font-bold text-slate-950">4. Acceptable Use</h2>
              <p>Contributors and companies must not upload unlawful content, personal identification documents belonging to third parties, or spam submissions. Violations may lead to account suspension and audit logging.</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
