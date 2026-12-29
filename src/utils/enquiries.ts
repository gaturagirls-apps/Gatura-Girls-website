import { ContactMessage, EnquiryChannel, EnquiryStatus } from '../types';

export const SCHOOL_PHONE_RAW = '254793328863';
export const SCHOOL_PHONE_DISPLAY = '+254 793 328 863';
export const SCHOOL_EMAIL = 'gaturagirls@gmail.com';
export const SCHOOL_NAME = 'St. Teresa Gatura Girls Senior School';

export const ENQUIRY_CATEGORIES = [
  'Grade 10 CBC Placement',
  'Fee Structure',
  'Boarding & Welfare',
  'Academics & Pathways',
  'Career & Job Application',
  'General Enquiry',
] as const;

export const CHANNEL_META: Record<EnquiryChannel, { label: string; shortLabel: string }> = {
  whatsapp: { label: 'WhatsApp', shortLabel: 'WhatsApp' },
  sms: { label: 'SMS Text', shortLabel: 'SMS' },
  call: { label: 'Phone Call', shortLabel: 'Call' },
  email: { label: 'Email', shortLabel: 'Email' },
};

export const STATUS_META: Record<EnquiryStatus, { label: string; badgeClass: string }> = {
  unread: {
    label: 'New',
    badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30',
  },
  read: {
    label: 'In Progress',
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/30',
  },
  replied: {
    label: 'Replied',
    badgeClass: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700',
  },
};

export interface ReplyTemplate {
  id: string;
  label: string;
  buildText: (msg: ContactMessage) => string;
}

export const REPLY_TEMPLATES: ReplyTemplate[] = [
  {
    id: 'cbc_placement',
    label: 'Grade 10 CBC Placement',
    buildText: (msg) => {
      const ref = msg.referenceCode ? ` (Ref: ${msg.referenceCode})` : '';
      const student = msg.studentName ? ` for ${msg.studentName}` : '';
      return `Hello ${msg.name}, thank you for contacting ${SCHOOL_NAME}${ref}. Regarding Grade 10 CBC Senior Secondary placement${student}, please visit our Principal's office (Mon–Fri, 8:00 AM–5:00 PM) with the Grade 9 KPSEA slip, birth certificate copy, Junior School leaving certificate, and medical report. You may also reply here or call ${SCHOOL_PHONE_DISPLAY} for assistance.`;
    },
  },
  {
    id: 'fees',
    label: 'Fee Structure & Office',
    buildText: (msg) => {
      const ref = msg.referenceCode ? ` (Ref: ${msg.referenceCode})` : '';
      return `Hello ${msg.name}, thank you for reaching out to ${SCHOOL_NAME}${ref}. For the current official fee structure and payment guidance, please contact our bursar's office on ${SCHOOL_PHONE_DISPLAY} or visit us Mon–Fri (8:00 AM–5:00 PM). We are happy to share a printed copy directly at the school office.`;
    },
  },
  {
    id: 'boarding',
    label: 'Boarding & Visiting Info',
    buildText: (msg) => {
      const ref = msg.referenceCode ? ` (Ref: ${msg.referenceCode})` : '';
      return `Hello ${msg.name}, thank you for your enquiry regarding boarding and school life at ${SCHOOL_NAME}${ref}. We operate a safe, disciplined boarding environment in Gatura, Murang'a County. Feel free to call ${SCHOOL_PHONE_DISPLAY} during office hours (Mon–Fri, 8 AM–5 PM) to schedule a visit or speak with the Deputy Principal.`;
    },
  },
  {
    id: 'directions',
    label: 'Directions & Matatu',
    buildText: (msg) => {
      const ref = msg.referenceCode ? ` (Ref: ${msg.referenceCode})` : '';
      return `Hello ${msg.name}, here are directions to ${SCHOOL_NAME}${ref}: By personal vehicle, drive from Thika → Blue Post → Gatanga → Kirwara all the way to Gatura. By public transport, go to Thika Naivas Supermarket and take a TKN Travellers Nissan matatu directly to Gatura. Call ${SCHOOL_PHONE_DISPLAY} if you need help on the way.`;
    },
  },
  {
    id: 'callback',
    label: 'Acknowledge / Will Call',
    buildText: (msg) => {
      const ref = msg.referenceCode ? ` (Ref: ${msg.referenceCode})` : '';
      return `Hello ${msg.name}, we have received your enquiry at ${SCHOOL_NAME}${ref} regarding "${msg.subject || 'General Enquiry'}". Our administration office is reviewing it and will follow up with you shortly. Urgent enquiries: ${SCHOOL_PHONE_DISPLAY}.`;
    },
  },
];

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateReferenceCode(): string {
  const year = new Date().getFullYear();
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
  }
  return `STG-${year}-${suffix}`;
}

export function getSenderInitials(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'P';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Normalizes Kenyan and international phone numbers to digits-only format for wa.me
 * (e.g. "0712 345 678" -> "254712345678"). Returns '' if invalid.
 */
export function normalizeKenyaPhone(raw?: string | null): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  // Fix common Kenyan typo: "+254 0712 345 678" -> "254712345678"
  if (digits.startsWith('2540') && digits.length >= 13) {
    digits = `254${digits.slice(4)}`;
  }
  if (digits.startsWith('254') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
  return digits.length >= 9 && digits.length <= 15 ? digits : '';
}

export function formatPhoneForDisplay(raw?: string | null): string {
  const normalized = normalizeKenyaPhone(raw);
  if (!normalized) return raw?.trim() || 'No Phone';
  if (normalized.startsWith('254') && normalized.length === 12) {
    return `+254 ${normalized.slice(3, 6)} ${normalized.slice(6, 9)} ${normalized.slice(9)}`;
  }
  return `+${normalized}`;
}

export function buildParentWhatsAppUrl(params: {
  referenceCode: string;
  name: string;
  phone?: string;
  subject?: string;
  studentName?: string;
  studentGrade?: string;
  message: string;
}): string {
  const lines = [
    `Hello ${SCHOOL_NAME},`,
    `Ref: ${params.referenceCode}`,
    `Name: ${params.name}`,
  ];
  if (params.phone) lines.push(`Phone: ${params.phone}`);
  if (params.studentName) {
    lines.push(`Student: ${params.studentName}${params.studentGrade ? ` (${params.studentGrade})` : ''}`);
  }
  if (params.subject) lines.push(`Topic: ${params.subject}`);
  lines.push('', params.message);
  return `https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildAdminReplyLinks(msg: ContactMessage, replyText: string) {
  const waDigits = normalizeKenyaPhone(msg.phone);
  const e164 = waDigits ? `+${waDigits}` : '';
  const refPrefix = msg.referenceCode ? `[${msg.referenceCode}] ` : '';
  const mailSubject = `${refPrefix}Re: ${msg.subject || 'School Enquiry'} — ${SCHOOL_NAME}`;

  return {
    hasPhone: Boolean(waDigits),
    whatsappUrl: waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(replyText)}` : '',
    smsUrl: e164 ? `sms:${e164}?body=${encodeURIComponent(replyText)}` : '',
    telUrl: e164 ? `tel:${e164}` : '',
    mailtoUrl: msg.email
      ? `mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(replyText)}`
      : '',
  };
}

export function toDateFromFirestore(ts: any): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  const parsed = new Date(ts);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatRelativeTime(ts: any): string {
  const date = toDateFromFirestore(ts);
  if (!date) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isOverdueEnquiry(msg: ContactMessage): boolean {
  if (msg.status === 'replied' || msg.status === 'closed') return false;
  const date = toDateFromFirestore(msg.createdAt);
  if (!date) return false;
  return Date.now() - date.getTime() > 24 * 60 * 60 * 1000;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Prevent CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportEnquiriesToCsv(messages: ContactMessage[]): void {
  const headers = [
    'Reference Code',
    'Status',
    'Submitted At',
    'Parent Name',
    'Phone',
    'Email',
    'Preferred Channel',
    'Category',
    'Student Name',
    'Student Grade',
    'Message',
    'Replied Via',
    'Handled By',
    'Internal Note',
  ];

  const rows = messages.map((m) => {
    const dt = toDateFromFirestore(m.createdAt);
    return [
      m.referenceCode || '',
      STATUS_META[m.status]?.label || m.status,
      dt ? dt.toISOString() : '',
      m.name,
      m.phone || '',
      m.email || '',
      m.preferredChannel || '',
      m.subject || 'General Enquiry',
      m.studentName || '',
      m.studentGrade || '',
      m.message,
      m.repliedVia || '',
      m.handledBy || '',
      m.adminNote || '',
    ].map(escapeCsvCell).join(',');
  });

  const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `stg-parent-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
