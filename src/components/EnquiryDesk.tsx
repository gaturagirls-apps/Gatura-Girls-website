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
  getSenderInitials,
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
  Save,
  Loader2,
  User,
  CheckCircle2,
  RotateCcw,
  Archive,
  ArrowLeft,
  Inbox,
  Send,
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

const AVATAR_TONES = [
  'bg-emerald-600 text-white',
  'bg-teal-600 text-white',
  'bg-amber-600 text-white',
  'bg-sky-600 text-white',
  'bg-indigo-600 text-white',
  'bg-rose-600 text-white',
];

function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function buildDefaultReply(msg: ContactMessage): string {
  const subj = (msg.subject || '').toLowerCase();
  const tpl = subj.includes('fee')
    ? REPLY_TEMPLATES.find((t) => t.id === 'fees')
    : subj.includes('boarding')
    ? REPLY_TEMPLATES.find((t) => t.id === 'boarding')
    : subj.includes('grade 10') || subj.includes('cbc')
    ? REPLY_TEMPLATES.find((t) => t.id === 'cbc_placement')
    : REPLY_TEMPLATES.find((t) => t.id === 'callback');
  return (tpl || REPLY_TEMPLATES[0]).buildText(msg);
}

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

  // Active conversation (split-pane messaging layout)
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Drafts & actions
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
        setSelectedId(null);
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

        setMessages((prev) => (reset ? page.items : [...prev, ...page.items]));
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

        setReplyDrafts((prev) => {
          const updated = { ...prev };
          for (const item of page.items) {
            if (!(item.id in updated)) {
              updated[item.id] = buildDefaultReply(item);
            }
          }
          return updated;
        });

        if (reset) {
          setSelectedId((curr) =>
            curr && page.items.some((i) => i.id === curr) ? curr : page.items[0]?.id ?? null
          );
          setMobileShowDetail(false);
        }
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

  const activeMessage = useMemo(() => {
    if (selectedId) {
      const found = filteredMessages.find((m) => m.id === selectedId);
      if (found) return found;
    }
    return filteredMessages[0] ?? null;
  }, [filteredMessages, selectedId]);

  const overdueVisibleCount = useMemo(
    () => messages.filter((m) => isOverdueEnquiry(m)).length,
    [messages]
  );

  const selectConversation = (msg: ContactMessage) => {
    setSelectedId(msg.id);
    setMobileShowDetail(true);
    if (!replyDrafts[msg.id]) {
      setReplyDrafts((prev) => ({
        ...prev,
        [msg.id]: buildDefaultReply(msg),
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
      showToast(`Opened ${CHANNEL_META[channel].label} for ${msg.name} & marked Replied.`, 'success');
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
        setMessages((prev) => {
          const next = prev.filter((m) => m.id !== msg.id);
          if (selectedId === msg.id) {
            setSelectedId(next[0]?.id ?? null);
            setMobileShowDetail(false);
          }
          return next;
        });
        showToast('Parent enquiry deleted.', 'success');
        loadCounts();
      } catch (err) {
        console.error('Delete failed:', err);
        showToast('Could not delete enquiry.', 'error');
      }
    });
  };

  const activeReplyText = activeMessage ? replyDrafts[activeMessage.id] ?? buildDefaultReply(activeMessage) : '';
  const activeLinks = activeMessage ? buildAdminReplyLinks(activeMessage, activeReplyText) : null;
  const activeCreatedDate = activeMessage ? toDateFromFirestore(activeMessage.createdAt) : null;
  const activeRepliedDate = activeMessage ? toDateFromFirestore(activeMessage.repliedAt) : null;
  const activeStatusMeta = activeMessage ? STATUS_META[activeMessage.status] || STATUS_META.unread : STATUS_META.unread;
  const activePreferredLabel = activeMessage?.preferredChannel
    ? CHANNEL_META[activeMessage.preferredChannel].shortLabel
    : activeMessage?.phone
    ? 'WhatsApp'
    : 'Email';

  return (
    <div className="space-y-4">
      {/* Compact KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total
          </span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {totalCount}
          </span>
        </div>
        <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            New
          </span>
          <span className="text-xl font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
            {unreadCount}
          </span>
        </div>
        <div className="px-3.5 py-2.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
            In Progress
          </span>
          <span className="text-xl font-extrabold text-sky-800 dark:text-sky-300 tabular-nums">
            {inProgressCount}
          </span>
        </div>
        <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Overdue
          </span>
          <span className="text-xl font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">
            {overdueVisibleCount}
          </span>
        </div>
      </div>

      {/* Filters & Toolbar */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, phone, student, ref code, or message..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Topics</option>
            {ENQUIRY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => exportEnquiriesToCsv(filteredMessages)}
              disabled={filteredMessages.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-xs font-bold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((sf) => {
            const active = statusFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors border ${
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
            Showing {filteredMessages.length} of {messages.length} loaded — load older to search more
          </span>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Main Split-Pane Messaging Workspace */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-slate-500 dark:text-slate-400 text-sm rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span>Loading parent enquiries...</span>
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="text-center py-14 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 space-y-2">
          <Inbox className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No matching parent enquiries found.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try switching the status filter or clearing your search query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm min-h-[540px]">
          {/* LEFT PANE: Conversation List */}
          <div
            className={`lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col max-h-[640px] ${
              mobileShowDetail ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Conversations</span>
              <span>{filteredMessages.length} shown</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredMessages.map((msg) => {
                const isSelected = activeMessage?.id === msg.id;
                const overdue = isOverdueEnquiry(msg);
                const statusMeta = STATUS_META[msg.status] || STATUS_META.unread;
                const rowLinks = buildAdminReplyLinks(msg, replyDrafts[msg.id] ?? buildDefaultReply(msg));
                const initials = getSenderInitials(msg.name);
                const avatarTone = getAvatarTone(msg.name || msg.id);

                return (
                  <div
                    key={msg.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectConversation(msg)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectConversation(msg);
                      }
                    }}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer relative ${
                      isSelected
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/70'
                    }`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-1 bg-emerald-600"
                      />
                    )}

                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold ${avatarTone}`}
                        >
                          {initials}
                        </div>
                        {msg.status === 'unread' && (
                          <span
                            aria-label="Unread"
                            className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-950"
                          />
                        )}
                      </div>

                      {/* Row Body */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-sm truncate ${
                              msg.status === 'unread'
                                ? 'font-extrabold text-slate-900 dark:text-white'
                                : 'font-bold text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {msg.name}
                          </p>
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                            {formatRelativeTime(msg.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                          {msg.message}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            {overdue && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[9px] font-bold uppercase">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                24h+
                              </span>
                            )}
                            {msg.studentName && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 truncate max-w-[120px]">
                                • {msg.studentName}
                              </span>
                            )}
                          </div>

                          {/* 1-Tap Quick Action Icons right on collapsed row */}
                          {rowLinks.hasPhone && (
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <a
                                href={rowLinks.whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => handleRecordReply(msg, 'whatsapp')}
                                title={`WhatsApp ${msg.name}`}
                                aria-label={`WhatsApp ${msg.name}`}
                                className="p-1.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366] text-emerald-800 dark:text-[#25D366] hover:text-slate-950 transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                              <a
                                href={rowLinks.smsUrl}
                                onClick={() => handleRecordReply(msg, 'sms')}
                                title={`SMS ${msg.name}`}
                                aria-label={`SMS ${msg.name}`}
                                className="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white transition-colors"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                              </a>
                              <a
                                href={rowLinks.telUrl}
                                onClick={() => handleRecordReply(msg, 'call')}
                                title={`Call ${msg.name}`}
                                aria-label={`Call ${msg.name}`}
                                className="p-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="p-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => loadMessages(false, lastDoc)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{loadingMore ? 'Loading older...' : 'Load Older Enquiries (20)'}</span>
                </button>
              </div>
            )}
          </div>

          {/* RIGHT PANE: Dedicated Active Conversation & Reply Composer */}
          <div
            className={`lg:col-span-7 flex flex-col max-h-[640px] bg-slate-50/60 dark:bg-slate-950 ${
              mobileShowDetail ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {!activeMessage || !activeLinks ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <MessageCircle className="w-10 h-10 opacity-40" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Select a parent conversation to reply
                </p>
                <p className="text-xs">
                  Choose any message on the left to view full details and send a WhatsApp, SMS, Call, or Email reply.
                </p>
              </div>
            ) : (
              <>
                {/* Sticky "Replying To" Header — impossible to lose track of recipient */}
                <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobileShowDetail(false)}
                        className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
                        aria-label="Back to enquiries list"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>

                      <div
                        className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-extrabold shrink-0 ${getAvatarTone(
                          activeMessage.name || activeMessage.id
                        )}`}
                      >
                        {getSenderInitials(activeMessage.name)}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Replying to
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                            {activeMessage.name}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${activeStatusMeta.badgeClass}`}
                          >
                            {activeStatusMeta.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                          {activeMessage.phone ? (
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {formatPhoneForDisplay(activeMessage.phone)}
                            </span>
                          ) : (
                            <span className="text-slate-400">No phone number</span>
                          )}
                          {activeMessage.email ? (
                            <span className="text-slate-600 dark:text-slate-400 truncate max-w-[200px]">
                              {activeMessage.email}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">No email provided</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(activeMessage)}
                      className="p-2 rounded-xl bg-red-600/10 hover:bg-red-600 text-red-600 hover:text-white transition-colors shrink-0"
                      title="Delete Enquiry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Metadata Pills + Status Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {activeMessage.referenceCode && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              `ref-${activeMessage.id}`,
                              activeMessage.referenceCode!,
                              'Reference code'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono font-bold hover:bg-emerald-600 hover:text-white transition-colors"
                          title="Copy reference code"
                        >
                          <span>{activeMessage.referenceCode}</span>
                          {copiedId === `ref-${activeMessage.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60" />
                          )}
                        </button>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 font-bold">
                        Prefers {activePreferredLabel}
                      </span>
                      {activeMessage.studentName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                          <User className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            {activeMessage.studentName}
                            {activeMessage.studentGrade ? ` (${activeMessage.studentGrade})` : ''}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeMessage.status !== 'in_progress' && activeMessage.status !== 'replied' && (
                        <button
                          type="button"
                          disabled={updatingId === activeMessage.id}
                          onClick={() => handleStatusChange(activeMessage.id, 'in_progress')}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-800 dark:text-sky-300 text-[11px] font-bold"
                        >
                          In Progress
                        </button>
                      )}
                      {activeMessage.status !== 'replied' && (
                        <button
                          type="button"
                          disabled={updatingId === activeMessage.id}
                          onClick={() => handleStatusChange(activeMessage.id, 'replied')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark Replied</span>
                        </button>
                      )}
                      {activeMessage.status !== 'closed' ? (
                        <button
                          type="button"
                          disabled={updatingId === activeMessage.id}
                          onClick={() => handleStatusChange(activeMessage.id, 'closed')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold"
                        >
                          <Archive className="w-3 h-3" />
                          <span>Close</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === activeMessage.id}
                          onClick={() => handleStatusChange(activeMessage.id, 'in_progress')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Scrollable Thread Body + Composer */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* Incoming Parent Message Bubble */}
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-1">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {activeMessage.name} • {activeMessage.subject || 'General Enquiry'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {activeCreatedDate
                            ? activeCreatedDate.toLocaleString('en-KE', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : formatRelativeTime(activeMessage.createdAt)}
                        </span>
                      </span>
                    </div>

                    <div className="rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                      <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                        {activeMessage.message}
                      </p>
                    </div>

                    {(activeMessage.handledBy || activeMessage.repliedVia || activeRepliedDate) && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 px-1 font-medium">
                        {activeMessage.repliedVia && (
                          <span>
                            Last replied via <strong>{CHANNEL_META[activeMessage.repliedVia].shortLabel}</strong>
                          </span>
                        )}
                        {activeRepliedDate && (
                          <span>
                            {' '}
                            on{' '}
                            {activeRepliedDate.toLocaleDateString('en-KE', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        )}
                        {activeMessage.handledBy && <span> • by {activeMessage.handledBy}</span>}
                      </p>
                    )}
                  </div>

                  {/* Reply Composer Card */}
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/30 p-4 space-y-3 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                        <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          Compose Reply to {activeMessage.name}
                          {activeMessage.phone ? ` (${formatPhoneForDisplay(activeMessage.phone)})` : ''}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Opens on your device — free
                      </span>
                    </div>

                    {/* Quick Templates */}
                    <div className="flex flex-wrap gap-1.5">
                      {REPLY_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(activeMessage, tpl.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={4}
                      value={activeReplyText}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [activeMessage.id]: e.target.value,
                        }))
                      }
                      aria-label={`Reply message to ${activeMessage.name}`}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:border-emerald-500 resize-y"
                    />

                    {/* One-Tap Send Buttons */}
                    <div className="flex flex-wrap gap-2">
                      {activeLinks.hasPhone ? (
                        <>
                          <a
                            href={activeLinks.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleRecordReply(activeMessage, 'whatsapp')}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-slate-950 text-xs font-extrabold transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={activeLinks.smsUrl}
                            onClick={() => handleRecordReply(activeMessage, 'sms')}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
                          >
                            <MessageSquareText className="w-4 h-4" />
                            <span>SMS</span>
                          </a>
                          <a
                            href={activeLinks.telUrl}
                            onClick={() => handleRecordReply(activeMessage, 'call')}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-bold transition-colors"
                          >
                            <Phone className="w-4 h-4" />
                            <span>Call</span>
                          </a>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 text-xs font-bold">
                          No phone number on file
                        </span>
                      )}

                      {activeLinks.mailtoUrl && (
                        <a
                          href={activeLinks.mailtoUrl}
                          onClick={() => handleRecordReply(activeMessage, 'email')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                        >
                          <Mail className="w-4 h-4" />
                          <span>Email</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(`reply-${activeMessage.id}`, activeReplyText, 'Reply text')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
                      >
                        {copiedId === `reply-${activeMessage.id}` ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>{copiedId === `reply-${activeMessage.id}` ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Internal Office Note */}
                  <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Private Office Note (Only visible to the two admin emails)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={noteDrafts[activeMessage.id] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [activeMessage.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g. Spoke with parent — coming Friday with KPSEA slip."
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 resize-none"
                      />
                      <button
                        type="button"
                        disabled={savingNoteId === activeMessage.id}
                        onClick={() => handleSaveNote(activeMessage.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold shrink-0"
                      >
                        {savingNoteId === activeMessage.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
