import React, { useEffect } from 'react';
import { X, Shield, FileText, Cookie, Mail, Phone, MapPin } from 'lucide-react';
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY, SCHOOL_PHONE_RAW } from '../utils/enquiries';

export type LegalTab = 'privacy' | 'terms' | 'cookies';

interface LegalModalProps {
  activeTab: LegalTab | null;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

const TABS: { id: LegalTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'privacy', label: 'Privacy Policy', icon: Shield },
  { id: 'terms', label: 'Terms of Service', icon: FileText },
  { id: 'cookies', label: 'Cookie & Storage Notice', icon: Cookie },
];

export const LegalModal: React.FC<LegalModalProps> = ({ activeTab, onChangeTab, onClose }) => {
  useEffect(() => {
    if (!activeTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 sm:px-8 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">
              St. Teresa Gatura Girls Senior School
            </p>
            <h2 id="legal-modal-title" className="font-display text-2xl font-semibold text-slate-900 dark:text-white mt-0.5">
              {TABS.find((t) => t.id === activeTab)?.label}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Last updated: December 2026 · Drafted for review under the Kenya Data Protection Act, 2019
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal notice"
            className="p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div
          role="tablist"
          aria-label="Legal documents"
          className="flex flex-wrap gap-1.5 px-6 sm:px-8 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 shrink-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  selected
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-6 sm:px-8 py-6 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          {activeTab === 'privacy' && (
            <>
              <p>
                St. Teresa Gatura Girls Senior School (&ldquo;the School&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) respects the privacy of parents, guardians, prospective students, alumni, staff, and website visitors. This notice explains what personal information this website actually collects and how it is handled.
              </p>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">1. What We Collect</h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Parent &amp; General Enquiry Form:</strong> Your full name, phone number, optional email address, preferred reply channel (WhatsApp, SMS, phone call, or email), enquiry category, and message content.
                  </li>
                  <li>
                    <strong>Optional Student Details:</strong> If you choose to enter a learner&rsquo;s name or current grade/level, that information is collected solely to help our office answer your admissions or academic enquiry. Only a parent or legal guardian should submit details about a student under 18.
                  </li>
                  <li>
                    <strong>Theme Preference (on your device):</strong> Your light/dark display choice is stored locally in your browser&rsquo;s <code className="text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">localStorage</code> and is never sent to us.
                  </li>
                  <li>
                    <strong>Aggregate Site Analytics:</strong> On the live website, we use Vercel Analytics and Speed Insights to measure aggregate page views and loading speed without setting advertising or cross-site tracking cookies.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">2. How We Use Your Information</h3>
                <p>
                  Enquiry details are used solely to review and respond to your question, arrange admissions or placement follow-up, and maintain internal communication records. We do not sell, rent, or use enquiry contact details for third-party marketing.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">3. Where Data Is Stored &amp; Third-Party Services</h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li><strong>Google Firebase (Cloud Firestore):</strong> Stores submitted enquiries so authorised school administrators can read and respond to them.</li>
                  <li><strong>Vercel:</strong> Hosts the website and collects privacy-focused aggregate traffic and performance metrics.</li>
                  <li><strong>WhatsApp (Meta):</strong> If you choose to tap a WhatsApp button, you leave this website and communicate under WhatsApp&rsquo;s own privacy policy.</li>
                  <li><strong>Google Maps &amp; Google Fonts:</strong> Displaying the campus map embed and web fonts causes your browser to connect to Google servers, which receive standard technical request data (such as IP address).</li>
                  <li><strong>YouTube (Privacy-Enhanced Mode):</strong> School choir and highlight videos load via <code className="text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">youtube-nocookie.com</code> only after you press play.</li>
                  <li><strong>Open-Meteo:</strong> Fetches live local weather data using the school&rsquo;s town coordinates (not your personal location).</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">4. Retention &amp; Security</h3>
                <p>
                  Access to submitted enquiries is restricted to authenticated school administrators. Enquiries are kept only as long as reasonably necessary to respond and complete follow-up communications. School leadership should review and document an official retention schedule before go-live (e.g., deleting resolved enquiries periodically).
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">5. Your Rights (Kenya Data Protection Act, 2019)</h3>
                <p>
                  Subject to applicable law, you may request access to, correction of, or deletion of personal data you submitted to us, or withdraw your consent, by contacting the school office below. You also have the right to raise concerns with the Office of the Data Protection Commissioner (ODPC) in Kenya.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">6. Contact the School</h3>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                  <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" /><span>St. Teresa Gatura Girls Senior School, P.O. Box 30-01013 Gatura, Gatanga Sub-County, Murang&rsquo;a County, Kenya</span></p>
                  <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" /><a href={`tel:+${SCHOOL_PHONE_RAW}`} className="font-semibold hover:underline">{SCHOOL_PHONE_DISPLAY}</a></p>
                  <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" /><a href={`mailto:${SCHOOL_EMAIL}`} className="font-semibold hover:underline">{SCHOOL_EMAIL}</a></p>
                </div>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <p>
                By accessing the official website of St. Teresa Gatura Girls Senior School, you agree to the following terms.
              </p>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">1. Informational Purpose</h3>
                <p>
                  This website provides general information about school programs, CBC Senior Secondary pathways, subject combinations, news, vacancies, campus life, and contact channels. While we strive to keep information accurate, official placement, admissions requirements, term dates, and fee structures are confirmed exclusively in writing by the School Administration / Bursar&rsquo;s office.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">2. No Online Payments or Sales</h3>
                <p>
                  This website does not process school fee payments, tuition checkouts, or online product sales. Do not send card details, M-Pesa PINs, or bank passwords through the enquiry form. For official fee payment details and any refund enquiries, contact the school bursar&rsquo;s office directly in person or via <a href={`tel:+${SCHOOL_PHONE_RAW}`} className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">{SCHOOL_PHONE_DISPLAY}</a>.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">3. Enquiries &amp; Acceptable Use</h3>
                <p>
                  You agree to provide truthful information when submitting an enquiry and not to submit spam, unlawful, abusive, or misleading content, or attempt to disrupt or gain unauthorised access to the site or its admin portal.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">4. Intellectual Property &amp; Photos</h3>
                <p>
                  School logos, written content, photos, and videos belong to St. Teresa Gatura Girls Senior School or their respective copyright holders (including the Catholic Diocese of Murang&rsquo;a for its crest). Do not copy, republish, or redistribute student photographs without the School&rsquo;s prior written permission.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">5. External Links &amp; Third-Party Services</h3>
                <p>
                  Links to external websites (such as Google Maps, YouTube, WhatsApp, or Open-Meteo weather credits) are provided for convenience. The School is not responsible for the content, availability, or privacy practices of third-party services.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">6. Governing Law &amp; Updates</h3>
                <p>
                  These terms are governed by the laws of the Republic of Kenya. We may update them from time to time; continued use of the site indicates acceptance of the revised terms.
                </p>
              </section>
            </>
          )}

          {activeTab === 'cookies' && (
            <>
              <p>
                This website keeps tracking to a minimum. We do <strong>not</strong> run advertising pixels, retargeting trackers, or social media login cookies.
              </p>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                      <th className="py-2.5 px-3 font-bold">Technology</th>
                      <th className="py-2.5 px-3 font-bold">Purpose</th>
                      <th className="py-2.5 px-3 font-bold">Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    <tr>
                      <td className="py-2.5 px-3 font-mono font-semibold">theme (localStorage)</td>
                      <td className="py-2.5 px-3">Remembers your light or dark mode preference on your device.</td>
                      <td className="py-2.5 px-3">Functional / Strictly necessary</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-mono font-semibold">st_teresa_gatura_* (localStorage)</td>
                      <td className="py-2.5 px-3">Caches public school location coordinates (24h) and live weather forecast (30m) on your device to reduce data usage.</td>
                      <td className="py-2.5 px-3">Functional / Performance cache</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">Vercel Analytics &amp; Speed Insights</td>
                      <td className="py-2.5 px-3">Measures aggregate page views and site speed on the live website without tracking cookies.</td>
                      <td className="py-2.5 px-3">Cookieless analytics</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">Google Maps Embed</td>
                      <td className="py-2.5 px-3">Displays the interactive school location map in the Location section. Google may set its own technical or preference cookies when the map loads.</td>
                      <td className="py-2.5 px-3">Third-party embed</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">YouTube Embed (youtube-nocookie.com)</td>
                      <td className="py-2.5 px-3">Plays official school choir videos in privacy-enhanced mode only after you click play.</td>
                      <td className="py-2.5 px-3">Third-party embed (click to load)</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 font-semibold">Firebase Auth (Admin only)</td>
                      <td className="py-2.5 px-3">Keeps authorised school administrators signed in to the Admin Portal. Ordinary public visitors never trigger this.</td>
                      <td className="py-2.5 px-3">Strictly necessary (staff only)</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Managing Browser Storage &amp; Cookies</h3>
                <p>
                  You can clear <code className="text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">localStorage</code> and block third-party cookies anytime in your browser settings. Blocking third-party cookies will not stop you from reading school information or submitting enquiries.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 sm:px-8 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
