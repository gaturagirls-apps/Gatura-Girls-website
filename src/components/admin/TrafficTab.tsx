import React from 'react';
import { BarChart3, ExternalLink, Gauge, Search, CheckCircle2, ShieldCheck } from 'lucide-react';

interface TrafficTabProps {
  unreadCount: number;
  newsTotal: number;
  jobsTotal: number;
  galleryTotal: number;
  videosTotal: number;
}

export const TrafficTab: React.FC<TrafficTabProps> = ({
  unreadCount,
  newsTotal,
  jobsTotal,
  galleryTotal,
  videosTotal,
}) => {
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
        <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
          <BarChart3 className="w-5 h-5 shrink-0" />
          <span>Visitor Traffic &amp; Performance Monitoring</span>
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
          This site is already wired with <strong>Vercel Web Analytics</strong> and{' '}
          <strong>Speed Insights</strong>. Every visitor on your live Vercel domain is counted
          with zero cookies and zero Firebase Firestore quota used—even during heavy admission-day
          traffic spikes.
        </p>
      </div>

      {/* Quick In-App Summary (zero extra Firestore reads) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Unread Enquiries', value: unreadCount },
          { label: 'News Posts', value: newsTotal },
          { label: 'Open Careers', value: jobsTotal },
          { label: 'Gallery Photos', value: galleryTotal },
          { label: 'School Videos', value: videosTotal },
        ].map((stat) => (
          <div
            key={stat.label}
            className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"
          >
            <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
              {stat.value}
            </p>
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mt-0.5">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* External Dashboards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="inline-flex p-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              Vercel Web Analytics
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              See live <strong>Visitors</strong>, <strong>Page Views</strong>, top pages, phones vs.
              desktops, countries, and referral links (WhatsApp, Google, direct).
            </p>
          </div>
          <a
            href="https://vercel.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
          >
            <span>Open Vercel Dashboard</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="inline-flex p-2 rounded-xl bg-blue-500/15 text-blue-700 dark:text-blue-400">
              <Gauge className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              Speed Insights
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Monitor real loading speeds on parents&rsquo; mobile networks (Core Web Vitals: LCP,
              CLS, INP) to spot slow pages early.
            </p>
          </div>
          <a
            href="https://vercel.com/dashboard"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors"
          >
            <span>Check Speed Insights</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="inline-flex p-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
              <Search className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              Google Search Console
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Track how many people find <em>St. Teresa Gatura Girls</em> on Google Search, the
              exact words they search, and sitemap indexing.
            </p>
          </div>
          <a
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors"
          >
            <span>Open Search Console</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* One-time Activation Checklist */}
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
          One-time setup to start seeing numbers
        </h4>
        <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              In Vercel, open your <strong>gatura-girls-website</strong> project &rarr; click the{' '}
              <strong>Analytics</strong> tab &rarr; click <strong>Enable</strong> (free Hobby tier:
              50,000 events/month).
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Click the <strong>Speed Insights</strong> tab &rarr; click <strong>Enable</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Redeploy once (or push your latest code). Numbers appear automatically within a few
              minutes of real visits on <code className="font-mono">gatura-girls-website.vercel.app</code>{' '}
              (preview <code className="font-mono">.run.app</code> visits are excluded so your stats
              stay clean).
            </span>
          </li>
        </ol>
        <p className="flex items-start gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Note: We intentionally do <strong>not</strong> write a public visitor counter into
            Firestore so traffic spikes never exhaust your free daily Firestore quota.
          </span>
        </p>
      </div>
    </div>
  );
};
