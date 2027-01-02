import React, { useState, useEffect } from 'react';
import { messagesService } from '../services/firebaseService';
import { FIELD_LIMITS, validateEmail } from '../utils/validation';
import { EnquiryChannel } from '../types';
import {
  ENQUIRY_CATEGORIES,
  CHANNEL_META,
  SCHOOL_EMAIL,
  SCHOOL_PHONE_DISPLAY,
  SCHOOL_PHONE_RAW,
  generateReferenceCode,
  normalizeKenyaPhone,
  buildParentWhatsAppUrl,
} from '../utils/enquiries';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  MessageCircle,
  MessageSquareText,
  ExternalLink,
  Copy,
  Check,
  User,
} from 'lucide-react';

interface SubmittedReceipt {
  referenceCode: string;
  name: string;
  phone: string;
  subject: string;
  preferredChannel: EnquiryChannel;
  studentName: string;
  studentGrade: string;
  message: string;
}

export interface ContactPrefill {
  subject: string;
  message: string;
  token: number;
}

interface ContactFormProps {
  prefill?: ContactPrefill | null;
  onOpenPrivacy?: () => void;
}

const CHANNEL_ORDER: EnquiryChannel[] = ['whatsapp', 'sms', 'call', 'email'];
const COOLDOWN_SECONDS = 15;

export const ContactForm: React.FC<ContactFormProps> = ({ prefill, onOpenPrivacy }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'Grade 10 CBC Placement',
    preferredChannel: 'whatsapp' as EnquiryChannel,
    studentName: '',
    studentGrade: '',
    message: '',
    website: '', // honeypot for automated bots
  });
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deliveryFailed, setDeliveryFailed] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setReceipt(null);
    setError(null);
    setFormData((prev) => ({
      ...prev,
      subject: prefill.subject,
      message: prefill.message,
    }));
  }, [prefill]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const phoneRequired = formData.preferredChannel !== 'email';
  const emailRequired = formData.preferredChannel === 'email';

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleChannelSelect = (channel: EnquiryChannel) => {
    setFormData((prev) => ({ ...prev, preferredChannel: channel }));
    setError(null);
    setDeliveryFailed(false);
  };

  const handleCopyReference = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.referenceCode);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const renderChannelIcon = (channel: EnquiryChannel) => {
    switch (channel) {
      case 'whatsapp':
        return <MessageCircle className="w-4 h-4" />;
      case 'sms':
        return <MessageSquareText className="w-4 h-4" />;
      case 'call':
        return <Phone className="w-4 h-4" />;
      case 'email':
        return <Mail className="w-4 h-4" />;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldown > 0 || submitting) return;

    // Silently ignore automated spam submissions
    if (formData.website.trim()) {
      setReceipt({
        referenceCode: generateReferenceCode(),
        name: formData.name.trim() || 'Parent',
        phone: formData.phone.trim(),
        subject: formData.subject,
        preferredChannel: formData.preferredChannel,
        studentName: formData.studentName.trim(),
        studentGrade: formData.studentGrade.trim(),
        message: formData.message.trim(),
      });
      return;
    }

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();
    const trimmedMessage = formData.message.trim();
    const trimmedStudentName = formData.studentName.trim();
    const trimmedStudentGrade = formData.studentGrade.trim();
    const trimmedSubject = formData.subject.trim() || 'General Enquiry';

    if (!trimmedName || !trimmedMessage) {
      setError('Please fill in your full name and enquiry message.');
      return;
    }
    if (emailRequired && !trimmedEmail) {
      setError('Please enter your email address so our office can reply by email.');
      return;
    }
    if (trimmedEmail && !validateEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phoneRequired && !trimmedPhone) {
      setError(
        `Please enter your phone number so our office can reply via ${CHANNEL_META[formData.preferredChannel].label}.`
      );
      return;
    }
    if (trimmedPhone && !normalizeKenyaPhone(trimmedPhone)) {
      setError('Please enter a valid phone number (e.g. 0712 345 678 or +254 712 345 678).');
      return;
    }
    if (!trimmedEmail && !trimmedPhone) {
      setError('Please provide either your phone number or your email address.');
      return;
    }
    if (!privacyConsent) {
      setError('Please confirm the privacy consent box before submitting your enquiry.');
      return;
    }

    const referenceCode = generateReferenceCode();
    setSubmitting(true);
    setError(null);
    setDeliveryFailed(false);

    try {
      await messagesService.create({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        subject: trimmedSubject,
        message: trimmedMessage,
        status: 'unread',
        referenceCode,
        preferredChannel: formData.preferredChannel,
        studentName: trimmedStudentName,
        studentGrade: trimmedStudentGrade,
      });

      setReceipt({
        referenceCode,
        name: trimmedName,
        phone: trimmedPhone,
        subject: trimmedSubject,
        preferredChannel: formData.preferredChannel,
        studentName: trimmedStudentName,
        studentGrade: trimmedStudentGrade,
        message: trimmedMessage,
      });
      setCooldown(COOLDOWN_SECONDS);
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: 'Grade 10 CBC Placement',
        preferredChannel: 'whatsapp',
        studentName: '',
        studentGrade: '',
        message: '',
        website: '',
      });
      setPrivacyConsent(false);
    } catch (err) {
      console.error('Error sending enquiry:', err);
      const raw = String(err instanceof Error ? err.message : err || '').toLowerCase();
      const isQuota =
        raw.includes('resource-exhausted') ||
        raw.includes('quota') ||
        raw.includes('free daily');
      setDeliveryFailed(true);
      setError(
        isQuota
          ? `Our online enquiry box has reached its free daily limit right now. Please call ${SCHOOL_PHONE_DISPLAY}, send your message via WhatsApp below, or email ${SCHOOL_EMAIL}.`
          : `We could not deliver your enquiry online right now. Please call ${SCHOOL_PHONE_DISPLAY}, send it via WhatsApp below, or email ${SCHOOL_EMAIL} directly.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="surface-base py-24 transition-colors relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="eyebrow">
            <Mail className="w-4 h-4" />
            <span>Connect With Us</span>
          </div>
          <h2 className="section-title">
            Parent Enquiries &amp; <em>Administration</em>
          </h2>
          <span className="section-rule" aria-hidden="true" />
          <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg font-light">
            Send your enquiry below and choose whether you would like our office to respond via WhatsApp, SMS, phone call, or email.
          </p>
        </div>

        {/* Form + Contact Info Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Contact Details Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-8 rounded-3xl bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-emerald-500/30 shadow-md space-y-6">
              <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">Contact Information</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-light">
                Reach our administration office directly on WhatsApp, phone, email, or in person during official hours.
              </p>

              <div className="space-y-4 text-sm text-slate-700 dark:text-slate-200">
                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Physical Location</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Gatura Town, Gatanga Sub-County, P.O. Box 30-01013 Gatura, Murang'a County, Kenya
                    </p>
                    <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                      Coordinates: -0.859845, 36.860207
                    </p>
                    <a
                      href="https://www.google.com/maps?q=-0.859845,36.860207"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline mt-1"
                    >
                      <span>Open Location in Google Maps</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Phone &amp; WhatsApp Desk</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{SCHOOL_PHONE_DISPLAY}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-1">
                      <a
                        href={`tel:+${SCHOOL_PHONE_RAW}`}
                        className="inline-flex items-center space-x-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                      >
                        <span>Call Office</span>
                      </a>
                      <a
                        href={`https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(
                          'Hello St. Teresa Gatura Girls Senior School, I have a parent enquiry.'
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1 text-xs text-emerald-700 dark:text-emerald-300 font-bold hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Official Email</p>
                    <a
                      href={`mailto:${SCHOOL_EMAIL}`}
                      className="text-xs text-slate-600 dark:text-slate-300 hover:underline"
                    >
                      {SCHOOL_EMAIL}
                    </a>
                  </div>
                </div>

                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Office Operating Hours</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Monday – Friday: 8:00 AM – 5:00 PM (EAT)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Typical enquiry response: 1–2 working days.
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Direct Channels */}
              <div className="pt-6 border-t border-slate-300 dark:border-slate-800 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Quick Direct Channels
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={`https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(
                      'Hello St. Teresa Gatura Girls Senior School, I have a parent enquiry.'
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-[#25D366] hover:text-slate-950 text-slate-700 dark:text-white text-xs font-bold transition-colors border border-slate-200 dark:border-slate-700"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={`tel:+${SCHOOL_PHONE_RAW}`}
                    aria-label="Call Office"
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-white text-xs font-bold transition-colors border border-slate-200 dark:border-slate-700"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call</span>
                  </a>
                  <a
                    href={`mailto:${SCHOOL_EMAIL}`}
                    aria-label="Send Email"
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-white text-xs font-bold transition-colors border border-slate-200 dark:border-slate-700"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Email</span>
                  </a>
                  <a
                    href="https://www.google.com/maps?q=-0.859845,36.860207"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Google Maps Directions"
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-white text-xs font-bold transition-colors border border-slate-200 dark:border-slate-700"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Directions</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Enquiry Form */}
          <div className="lg:col-span-7">
            <div className="p-8 sm:p-10 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 shadow-xl space-y-6">
              <div className="space-y-1">
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Submit a Parent or General Enquiry
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Every enquiry receives a reference code and goes directly to the school administration desk. Email is optional when you provide your phone number.
                </p>
              </div>

              {/* Fast Direct Reach Bar for Parents on Mobile / Slow Data */}
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 mr-auto">
                  Quickest way to reach us:
                </span>
                <a
                  href={`https://wa.me/${SCHOOL_PHONE_RAW}?text=${encodeURIComponent(
                    'Hello St. Teresa Gatura Girls Senior School, I have a Grade 10 / parent enquiry.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-slate-950 font-extrabold text-xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Office</span>
                </a>
                <a
                  href={`tel:+${SCHOOL_PHONE_RAW}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 font-bold text-xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Call {SCHOOL_PHONE_DISPLAY}</span>
                </a>
              </div>

              {receipt ? (
                <div className="p-6 sm:p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-5 animate-fade-in">
                  <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm shadow-emerald-500/30">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      Enquiry Received!
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                      Thank you, <strong>{receipt.name}</strong>. Our office will follow up via{' '}
                      <strong>{CHANNEL_META[receipt.preferredChannel].label}</strong> within 1–2 working days (Mon–Fri, 8:00 AM – 5:00 PM EAT).
                    </p>
                  </div>

                  {/* Reference Code Box */}
                  <div className="inline-flex items-center space-x-3 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-emerald-500/40">
                    <div className="text-left">
                      <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500 dark:text-slate-400">
                        Reference Code
                      </p>
                      <p className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                        {receipt.referenceCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyReference}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                    >
                      {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {/* Instant Free WhatsApp Handoff */}
                  <div className="pt-2 space-y-3 max-w-md mx-auto">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Want an even faster response? Send this reference straight to our school WhatsApp line for free:
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                      <a
                        href={buildParentWhatsAppUrl({
                          referenceCode: receipt.referenceCode,
                          name: receipt.name,
                          phone: receipt.phone,
                          subject: receipt.subject,
                          studentName: receipt.studentName,
                          studentGrade: receipt.studentGrade,
                          message: receipt.message,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-slate-950 font-extrabold text-xs shadow-sm transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Also Send via WhatsApp</span>
                      </a>
                      <a
                        href={`tel:+${SCHOOL_PHONE_RAW}`}
                        className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 font-bold text-xs transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Call Office</span>
                      </a>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setReceipt(null)}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      Send Another Enquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Honeypot field hidden from human visitors */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="contact-website">Website</label>
                    <input
                      id="contact-website"
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.website}
                      onChange={handleChange}
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-semibold space-y-2.5"
                    >
                      <p>{error}</p>
                      {(deliveryFailed || formData.message.trim()) && (
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`tel:+${SCHOOL_PHONE_RAW}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-300 dark:border-red-500/40 text-red-800 dark:text-red-200 font-bold px-3 py-1.5 text-[11px]"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Call {SCHOOL_PHONE_DISPLAY}</span>
                          </a>
                          <a
                            href={buildParentWhatsAppUrl({
                              referenceCode: 'WEB-DIRECT',
                              name: formData.name.trim() || 'Parent',
                              phone: formData.phone.trim(),
                              subject: formData.subject,
                              studentName: formData.studentName.trim(),
                              studentGrade: formData.studentGrade.trim(),
                              message:
                                formData.message.trim() ||
                                'Hello St. Teresa Gatura Girls Senior School, I would like to make an enquiry.',
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1fb858] text-slate-950 font-bold px-3 py-1.5 text-[11px]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Send via WhatsApp</span>
                          </a>
                          <a
                            href={`mailto:${SCHOOL_EMAIL}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold px-3 py-1.5 text-[11px]"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>{SCHOOL_EMAIL}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Preferred Reply Channel */}
                  <div className="space-y-2">
                    <p id="reply-channel-label" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      How would you like us to reply? *
                    </p>
                    <div
                      role="group"
                      aria-labelledby="reply-channel-label"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                      {CHANNEL_ORDER.map((channel) => {
                        const active = formData.preferredChannel === channel;
                        return (
                          <button
                            key={channel}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handleChannelSelect(channel)}
                            className={`flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                              active
                                ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
                                : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                            }`}
                          >
                            {renderChannelIcon(channel)}
                            <span>{CHANNEL_META[channel].shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label htmlFor="contact-name" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Parent / Sender Full Name *
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        name="name"
                        autoComplete="name"
                        required
                        maxLength={FIELD_LIMITS.messages.name}
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="e.g. Jane Wanjiku"
                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="contact-phone" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Phone Number {phoneRequired ? '*' : '(Optional)'}
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        name="phone"
                        autoComplete="tel"
                        required={phoneRequired}
                        maxLength={FIELD_LIMITS.messages.phone}
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="e.g. 0712 345 678"
                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label htmlFor="contact-email" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Email Address {emailRequired ? '*' : '(Optional)'}
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        required={emailRequired}
                        maxLength={FIELD_LIMITS.messages.email}
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="e.g. jane@example.com"
                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="contact-subject" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Enquiry Category
                      </label>
                      <select
                        id="contact-subject"
                        name="subject"
                        value={formData.subject}
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                      >
                        {ENQUIRY_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Optional Learner Details */}
                  <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="contact-student-name" className="text-xs font-bold text-slate-700 dark:text-slate-300 inline-flex items-center space-x-1">
                          <User className="w-3 h-3" />
                          <span>Student Name (Optional)</span>
                        </label>
                        <input
                          id="contact-student-name"
                          type="text"
                          name="studentName"
                          maxLength={FIELD_LIMITS.messages.studentName}
                          value={formData.studentName}
                          onChange={handleChange}
                          placeholder="e.g. Mary Muthoni"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="contact-student-grade" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Current Grade / Level (Optional)
                        </label>
                        <input
                          id="contact-student-grade"
                          type="text"
                          name="studentGrade"
                          maxLength={FIELD_LIMITS.messages.studentGrade}
                          value={formData.studentGrade}
                          onChange={handleChange}
                          placeholder="e.g. Grade 9 / Grade 10"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Only share a student&rsquo;s details if you are the parent or legal guardian. Do not send sensitive ID numbers, M-Pesa PINs, or medical records here.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="contact-message" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Message Content *
                      </label>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {formData.message.length} / {FIELD_LIMITS.messages.message}
                      </span>
                    </div>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={4}
                      required
                      maxLength={FIELD_LIMITS.messages.message}
                      value={formData.message}
                      onChange={handleChange}
                      placeholder="Write your detailed enquiry or question here..."
                      className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-emerald-500 resize-none"
                    />
                  </div>

                  {/* Data-Use Notice & Required Consent */}
                  <div className="p-3.5 rounded-2xl bg-slate-100/90 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                    <label
                      htmlFor="contact-privacy-consent"
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        id="contact-privacy-consent"
                        type="checkbox"
                        required
                        checked={privacyConsent}
                        onChange={(e) => setPrivacyConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-400 text-emerald-700 focus:ring-emerald-600 shrink-0"
                      />
                      <span>
                        I consent to St. Teresa Gatura Girls Senior School storing and using this information solely to respond to my enquiry (stored securely in Cloud Firestore for authorised school staff only). If I included a student&rsquo;s details, I confirm I am the parent or legal guardian.{' '}
                        {onOpenPrivacy && (
                          <button
                            type="button"
                            onClick={onOpenPrivacy}
                            className="font-bold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-800 dark:hover:text-emerald-300"
                          >
                            Read Privacy Policy
                          </button>
                        )}
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || cooldown > 0}
                    className="w-full flex items-center justify-center space-x-2 py-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-xl shadow-emerald-500/20 transition-all"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Submitting Enquiry...'
                        : cooldown > 0
                        ? `Please wait ${cooldown}s`
                        : 'Submit Enquiry'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
