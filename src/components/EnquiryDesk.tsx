import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ContactMessage, EnquiryChannel, EnquiryStatus } from '../types';
import { messagesService } from '../services/firebaseService';
import { auth, QueryDocumentSnapshot, DocumentData } from '../firebase';
import { isAuthorizedAdminEmail } from '../utils/validation';
import {
  ENQUIRY_CATEGORIES,
  CHANNEL_META,
  STATUS_META,
  REPLY_TEMPLATES,
  formatPhoneForDisplay,
  buildAdminReplyLinks,
  formatRelativeTime,
  isOverdueEnquiry,
  toDateFromFirestore,
  exportEnquiriesToCsv,
} from '../utils/enquiries';
import {
  MessageCircle,
  MessageSquareText,
  Phone,
  Mail,
  Search,
  RefreshCw,
  Download,
  Copy,
  Check,
  Trash2,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Save,
  Loader2,
  User,
  CheckCircle2,
  RotateCcw,
  Archive,
} from 'lucide-react';

interface EnquiryDeskProps {
  onUnreadCountChange?: (count: number) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onConfirmDelete: (id: string, onConfirm: () => Promise<void>) => void;
}

type StatusFilter = 'all' | 'unread' | 'in_progress' | 'replied' | 'closed';

const PAGE_SIZE = 20;

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'New' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'replied', label: 'Replied' },
  { id: 'closed', label: 'Closed' },
];

export const EnquiryDesk: React.FC<EnquiryDeskProps> = ({
  onUnreadCountChange,
  showToast,
  onConfirmDelete,
}) => {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);

  // Server-side counts (cheap aggregate reads)
  const [totalCount, setTotalCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [inProgressCount, setInProgressCount] = useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Per-card interactive state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const ensureAuthorizedAdmin = useCallback(async () => {
    const user = auth.currentUser;
    if (!user || !user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
      return false;
    }
    try {
      await user.getIdToken();
      return true;
    } catch {
      return false;
    }
  }, []);

  const loadCounts = useCallback(async () => {
    const ok = await ensureAuthorizedAdmin();
    if (!ok) return;
    try {
      const [total, unread, inProgress] = await Promise.all([
        messagesService.count(),
        messagesService.count([{ field: 'status', op: '==', value: 'unread' }]),
        messagesService.count([{ field: 'status', op: '==', value: 'in_progress' }]),
      ]);
      setTotalCount(total);
      setUnreadCount(unread);
      setInProgressCount(inProgress);
      onUnreadCountChange?.(unread);
    } catch (err) {
      console.warn('Could not load enquiry counts:', err);
    }
  }, [ensureAuthorizedAdmin, onUnreadCountChange]);

  const loadMessages = useCallback(
    async (reset: boolean = true, cursor?: QueryDocumentSnapshot<DocumentData> | null) => {
      if (reset) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      const ok = await ensureAuthorizedAdmin();
      if (!ok) {
        setMessages([]);
        setHasMore(false);
        setLoading(false);
        setLoadingMore(false);
        setError(
          'Please sign in with an authorized school administrator Google account to view parent enquiries.'
        );
        return;
      }

      try {
        const filters =
          statusFilter !== 'all'
            ? [{ field: 'status', op: '==' as const, value: statusFilter }]
            : undefined;

        const page = await messagesService.fetchPage<ContactMessage>({
          pageSize: PAGE_SIZE,
          filters,
          orderByField: 'createdAt',
          orderDirection: 'desc',
          cursor: reset ? null : cursor,
        });

        setMessages((prev) => {
          const next = reset ? page.items : [...prev, ...page.items];
          return next;
        });
        setLastDoc(page.lastDoc);
        setHasMore(page.hasMore);

        setNoteDrafts((prev) => {
          const updated = { ...prev };
          for (const item of page.items) {
            if (reset || !(item.id in updated)) {
              updated[item.id] = item.adminNote || '';
            }
          }
          return updated;
        });
      } catch (err: any) {
        console.error('Failed to load enquiries:', err);
        const rawMsg = String(err?.message || err || '');
        const lowerMsg = rawMsg.toLowerCase();
        if (lowerMsg.includes('quota exceeded') || lowerMsg.includes('resource-exhausted') || lowerMsg.includes('free daily')) {
          setError(
            'Daily free Firestore quota has been exceeded for this project. Quota resets at midnight Pacific Time—your enquiries are safe in Firestore and will load again after reset or plan upgrade.'
          );
        } else if (lowerMsg.includes('index')) {
          setError(
            'This filter requires the Firestore composite index (status + createdAt). Switch back to "All" or deploy firestore.indexes.json.'
          );
        } else if (lowerMsg.includes('missing or insufficient permissions') || lowerMsg.includes('permission-denied')) {
          setError(
            'Unable to load parent enquiries due to permissions. Please confirm you are signed in with a verified authorized admin email (gaturagirls@gmail.com or frankmuthomi30@gmail.com).'
          );
        } else {
          setError('Unable to load parent enquiries right now. Please try again in a moment.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [ensureAuthorizedAdmin, statusFilter]
  );

  useEffect(() => {
    loadMessages(true, null);
  }, [loadMessages]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const handleRefresh = () => {
    loadMessages(true, null);
    loadCounts();
  };

  const filteredMessages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return messages.filter((msg) => {
      if (categoryFilter !== 'all' && (msg.subject || 'General Enquiry') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        msg.referenceCode,
        msg.name,
        msg.phone,
        msg.email,
        msg.studentName,
        msg.studentGrade,
        msg.subject,
        msg.message,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [messages, categoryFilter, searchTerm]);

  const overdueVisibleCount = useMemo(
    () => messages.filter((m) => isOverdueEnquiry(m)).length,
    [messages]
  );

  const toggleExpand = (msg: ContactMessage) => {
    if (expandedId === msg.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(msg.id);
    if (!replyDrafts[msg.id]) {
      const defaultTemplate =
        msg.subject?.toLowerCase().includes('fee')
          ? REPLY_TEMPLATES.find((t) => t.id === 'fees')
          : msg.subject?.toLowerCase().includes('boarding')
          ? REPLY_TEMPLATES.find((t) => t.id === 'boarding')
          : msg.subject?.toLowerCase().includes('grade 10') ||
            msg.subject?.toLowerCase().includes('cbc')
          ? REPLY_TEMPLATES.find((t) => t.id === 'cbc_placement')
          : REPLY_TEMPLATES.find((t) => t.id === 'callback');
      setReplyDrafts((prev) => ({
        ...prev,
        [msg.id]: (defaultTemplate || REPLY_TEMPLATES[0]).buildText(msg),
      }));
    }
  };

  const applyTemplate = (msg: ContactMessage, templateId: string) => {
    const tpl = REPLY_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setReplyDrafts((prev) => ({ ...prev, [msg.id]: tpl.buildText(msg) }));
  };

  const patchLocalMessage = (id: string, patch: Partial<ContactMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleStatusChange = async (id: string, nextStatus: EnquiryStatus) => {
    setUpdatingId(id);
    try {
      await messagesService.markStatus(id, nextStatus);
      patchLocalMessage(id, { status: nextStatus });
      showToast(`Enquiry marked as ${STATUS_META[nextStatus].label}.`, 'success');
      loadCounts();
    } catch (err) {
      console.error('Status update failed:', err);
      showToast('Failed to update enquiry status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRecordReply = async (msg: ContactMessage, channel: EnquiryChannel) => {
    setUpdatingId(msg.id);
    try {
      await messagesService.recordReply(msg.id, channel);
      patchLocalMessage(msg.id, {
        status: 'replied',
        repliedVia: channel,
        repliedAt: new Date().toISOString(),
      });
      showToast(`Opened ${CHANNEL_META[channel].label} & marked as Replied.`, 'success');
      loadCounts();
    } catch (err) {
      console.error('Failed to record reply:', err);
      showToast('Reply opened, but status could not be saved.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async (id: string) => {
    setSavingNoteId(id);
    try {
      const noteText = (noteDrafts[id] || '').trim();
      await messagesService.saveAdminNote(id, noteText);
      patchLocalMessage(id, { adminNote: noteText });
      showToast('Internal note saved.', 'success');
    } catch (err) {
      console.error('Failed to save note:', err);
      showToast('Failed to save internal note.', 'error');
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleCopyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      showToast(`${label} copied to clipboard.`, 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('Clipboard access blocked in this browser.', 'error');
    }
  };

  const handleDelete = (msg: ContactMessage) => {
    onConfirmDelete(msg.id, async () => {
      try {
        await messagesService.delete(msg.id);
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        if (expandedId === msg.id) setExpandedId(null);
        showToast('Parent enquiry deleted.', 'success');
        loadCounts();
      } catch (err) {
        console.error('Delete failed:', err);
        showToast('Could not delete enquiry.', 'error');
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Enquiries
          </p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {totalCount}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            New / Unread
          </p>
          <p className="text-2xl font-extrabold text-amber-800 dark:text-amber-300 mt-1">
            {unreadCount}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
            In Progress
          </p>
          <p className="text-2xl font-extrabold text-sky-800 dark:text-sky-300 mt-1">
            {inProgressCount}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Overdue (&gt;24h)
          </p>
          <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-300 mt-1">
            {overdueVisibleCount}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ref code, parent name, phone, student, or message..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Categories</option>
            {ENQUIRY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => exportEnquiriesToCsv(filteredMessages)}
              disabled={filteredMessages.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-xs font-bold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((sf) => {
            const active = statusFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                {sf.label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400">
            Free reply desk: opens WhatsApp, SMS, Phone, or Email on your device.
          </span>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Enquiry List */}
      {loading ? (
        <div className="flex items-center justify-center py-14 space-x-2 text-slate-500 dark:text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span>Loading parent enquiries...</span>
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="text-center py-12 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 space-y-2">
          <MessageCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No matching parent enquiries found.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try switching the status filter or clearing your search query.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
          {filteredMessages.map((msg) => {
            const isExpanded = expandedId === msg.id;
            const overdue = isOverdueEnquiry(msg);
            const statusMeta = STATUS_META[msg.status] || STATUS_META.unread;
            const preferredLabel = msg.preferredChannel
              ? CHANNEL_META[msg.preferredChannel].shortLabel
              : 'Email';
            const replyText = replyDrafts[msg.id] ?? '';
            const links = buildAdminReplyLinks(msg, replyText);
            const repliedDate = toDateFromFirestore(msg.repliedAt);

            return (
              <div
                key={msg.id}
                className={`rounded-2xl bg-slate-50 dark:bg-slate-950 border transition-colors ${
                  overdue
                    ? 'border-rose-500/50'
                    : msg.status === 'unread'
                    ? 'border-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Card Header */}
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {msg.referenceCode && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(`ref-${msg.id}`, msg.referenceCode!, 'Reference code')
                          }
                          title="Click to copy reference code"
                          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[11px] font-bold hover:bg-emerald-600 hover:text-white transition-colors"
                        >
                          <span>{msg.referenceCode}</span>
                          {copiedId === `ref-${msg.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60" />
                          )}
                        </button>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {overdue && (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[10px] font-bold uppercase">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Overdue</span>
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 text-[10px] font-bold">
                        Prefers {preferredLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                        {msg.subject || 'General Enquiry'}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatRelativeTime(msg.createdAt)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(msg)}
                        className="p-1.5 rounded-lg bg-red-600/10 hover:bg-red-600 text-red-600 hover:text-white transition-colors"
                        title="Delete Enquiry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Parent & Student Details */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span className="font-extrabold text-slate-900 dark:text-white text-sm">
                      {msg.name}
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                      {formatPhoneForDisplay(msg.phone)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">{msg.email}</span>
                    {msg.studentName && (
                      <span className="inline-flex items-center space-x-1 text-slate-700 dark:text-slate-300 font-semibold">
                        <User className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          Student: {msg.studentName}
                          {msg.studentGrade ? ` (${msg.studentGrade})` : ''}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Message Body */}
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed bg-white dark:bg-slate-900/70 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                    {msg.message}
                  </p>

                  {/* Quick Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleExpand(msg)}
                        className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{isExpanded ? 'Hide Reply Desk' : 'Reply (WhatsApp / SMS / Email)'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {msg.status !== 'in_progress' && msg.status !== 'replied' && (
                        <button
                          type="button"
                          disabled={updatingId === msg.id}
                          onClick={() => handleStatusChange(msg.id, 'in_progress')}
                          className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-800 dark:text-sky-300 border border-sky-500/30 text-xs font-bold"
                        >
                          <span>Mark In Progress</span>
                        </button>
                      )}

                      {msg.status !== 'replied' && (
                        <button
                          type="button"
                          disabled={updatingId === msg.id}
                          onClick={() => handleStatusChange(msg.id, 'replied')}
                          className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Replied</span>
                        </button>
                      )}

                      {msg.status !== 'closed' ? (
                        <button
                          type="button"
                          disabled={updatingId === msg.id}
                          onClick={() => handleStatusChange(msg.id, 'closed')}
                          className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>Close</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === msg.id}
                          onClick={() => handleStatusChange(msg.id, 'in_progress')}
                          className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>

                    {/* Accountability Footer */}
                    {(msg.handledBy || msg.repliedVia || repliedDate) && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {msg.repliedVia && (
                          <span>
                            Replied via <strong>{CHANNEL_META[msg.repliedVia].shortLabel}</strong>
                          </span>
                        )}
                        {repliedDate && (
                          <span>
                            {' '}
                            on {repliedDate.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}
                          </span>
                        )}
                        {msg.handledBy && <span> • Handled by {msg.handledBy}</span>}
                      </p>
                    )}
                  </div>
                </div>

                {/* Expandable Reply Panel + Internal Notes */}
                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-b-2xl space-y-4">
                    {/* Quick Template Picker */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Quick Reply Templates
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {REPLY_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(msg, tpl.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Editable Reply Box */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Reply Message (Sent directly from your phone or computer — zero SMS fees)
                      </label>
                      <textarea
                        rows={4}
                        value={replyText}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:border-emerald-500 resize-y"
                      />
                    </div>

                    {/* One-Tap Send Buttons */}
                    <div className="flex flex-wrap gap-2">
                      {links.hasPhone ? (
                        <a
                          href={links.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleRecordReply(msg, 'whatsapp')}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-slate-950 text-xs font-extrabold transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Send on WhatsApp</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 text-xs font-bold cursor-not-allowed">
                          <MessageCircle className="w-4 h-4" />
                          <span>No Phone</span>
                        </span>
                      )}

                      {links.hasPhone ? (
                        <a
                          href={links.smsUrl}
                          onClick={() => handleRecordReply(msg, 'sms')}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                        >
                          <MessageSquareText className="w-4 h-4" />
                          <span>Send SMS</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 text-xs font-bold cursor-not-allowed">
                          <MessageSquareText className="w-4 h-4" />
                          <span>SMS Unavailable</span>
                        </span>
                      )}

                      {links.hasPhone && (
                        <a
                          href={links.telUrl}
                          onClick={() => handleRecordReply(msg, 'call')}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-bold transition-colors"
                        >
                          <Phone className="w-4 h-4" />
                          <span>Call</span>
                        </a>
                      )}

                      {links.mailtoUrl && (
                        <a
                          href={links.mailtoUrl}
                          onClick={() => handleRecordReply(msg, 'email')}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                        >
                          <Mail className="w-4 h-4" />
                          <span>Send Email</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyText(`reply-${msg.id}`, replyText, 'Reply text')}
                        className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
                      >
                        {copiedId === `reply-${msg.id}` ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>{copiedId === `reply-${msg.id}` ? 'Copied' : 'Copy Text'}</span>
                      </button>
                    </div>

                    {/* Internal Staff Note */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Internal Office Note (Only visible to the two admin emails)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={noteDrafts[msg.id] ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                          }
                          placeholder="e.g. Spoke with parent on Tuesday — asked to bring KPSEA slip on Friday morning."
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 resize-none"
                        />
                        <button
                          type="button"
                          disabled={savingNoteId === msg.id}
                          onClick={() => handleSaveNote(msg.id)}
                          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold shrink-0"
                        >
                          {savingNoteId === msg.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Save Note</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {hasMore && (
            <div className="text-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadMessages(false, lastDoc)}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
              >
                {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{loadingMore ? 'Loading...' : 'Load Older Enquiries'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
