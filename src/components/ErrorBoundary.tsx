import React from 'react';
import { Phone, Mail, MessageCircle, RefreshCw } from 'lucide-react';
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY, SCHOOL_PHONE_RAW } from '../utils/enquiries';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: ErrorBoundaryProps;
  declare state: ErrorBoundaryState;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Unhandled application error:', error);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const whatsappHref = `https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(
      'Hello St. Teresa Gatura Girls Senior School, I would like assistance with 2027 Admissions.'
    )}`;

    return (
      <div className="min-h-screen bg-[#faf7f2] dark:bg-[#09130f] text-[#14120f] dark:text-[#f3f0e9] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#11221a] border border-[#e5dfd2] dark:border-white/10 p-8 shadow-xl dark:shadow-black/60 text-center space-y-5">
          <img
            src="/logo.png"
            alt="St. Teresa Gatura Girls Senior School"
            className="h-16 w-auto mx-auto"
          />
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-semibold text-[#113b29] dark:text-[#f6f2ea]">
              St. Teresa Gatura Girls
            </h1>
            <p className="text-sm text-[#4a4338] dark:text-[#d8dfd8] leading-relaxed">
              The page ran into a temporary loading issue. Please refresh below—or contact the school office directly.
            </p>
          </div>

          <button
            type="button"
            onClick={this.handleReload}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest-800 hover:bg-forest-700 text-white font-bold text-sm py-3 px-4 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reload Website</span>
          </button>

          <div className="pt-3 border-t border-[#e5dfd2] dark:border-white/10 grid grid-cols-1 gap-2 text-xs font-semibold">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-slate-950 py-2.5 px-4 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp School Office</span>
            </a>
            <div className="flex items-center justify-center gap-4 pt-1 text-[#216b4b] dark:text-[#ecce7c]">
              <a href={`tel:${SCHOOL_PHONE_DISPLAY.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 hover:underline">
                <Phone className="w-3.5 h-3.5" />
                <span>{SCHOOL_PHONE_DISPLAY}</span>
              </a>
              <a href={`mailto:${SCHOOL_EMAIL}`} className="inline-flex items-center gap-1 hover:underline">
                <Mail className="w-3.5 h-3.5" />
                <span>{SCHOOL_EMAIL}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
