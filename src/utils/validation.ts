export const ADMIN_EMAILS = [
  'gaturagirls@gmail.com',
  'frankmuthomi30@gmail.com',
] as const;

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export const NEWS_CATEGORIES = ['Academics', 'Events', 'Sports', 'Announcements', 'CBC Updates'] as const;
export const GALLERY_CATEGORIES = ['Events', 'Facilities', 'Sports', 'Academics', 'Student Life'] as const;
export const EMPLOYMENT_TYPES = ['Full-time', 'Contract', 'Part-time', 'Teaching Practice'] as const;
export const MESSAGE_STATUSES = ['unread', 'read', 'in_progress', 'replied', 'closed'] as const;
export const MESSAGE_CHANNELS = ['whatsapp', 'sms', 'call', 'email'] as const;
export const FAQ_CATEGORIES = ['General', 'Admissions', 'Academics', 'Boarding & Facilities'] as const;
export const LINK_CATEGORIES = ['Downloads', 'Portals', 'Circulars', 'KICD/CBC'] as const;

export const FIELD_LIMITS = {
  news: {
    title: 200,
    date: 60,
    excerpt: 500,
    content: 20000,
    imageUrl: 2048,
    attachmentUrl: 2048,
  },
  jobs: {
    title: 200,
    department: 120,
    deadline: 60,
    description: 5000,
    requirementsMaxItems: 30,
    requirementItemMaxLen: 300,
    attachmentUrl: 2048,
  },
  banners: {
    title: 160,
    subtitle: 400,
    imageUrl: 2048,
    ctaText: 80,
    ctaLink: 500,
    orderMin: 0,
    orderMax: 10000,
  },
  gallery: {
    title: 200,
    imageUrl: 2048,
    caption: 500,
  },
  leadership: {
    name: 160,
    role: 120,
    title: 160,
    bio: 3000,
    quote: 600,
    imageUrl: 2048,
    orderMin: 0,
    orderMax: 10000,
  },
  heroSlides: {
    title: 200,
    subtitle: 500,
    tag: 80,
    image: 2048,
    orderMin: 0,
    orderMax: 10000,
  },
  featured_videos: {
    title: 200,
    youtubeUrl: 500,
    videoId: 32,
    description: 1000,
    thumbnailUrl: 2048,
    orderMin: 0,
    orderMax: 10000,
  },
  messages: {
    name: 150,
    email: 254,
    phone: 40,
    subject: 150,
    message: 5000,
    referenceCode: 32,
    studentName: 120,
    studentGrade: 60,
    adminNote: 1000,
    handledBy: 254,
  },
} as const;

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampOrder(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(10000, num));
}

export function isValidUrlOrRelative(value: string, allowEmpty: boolean): boolean {
  if (!value) return allowEmpty;
  if (value.startsWith('data:')) return false;
  return (
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    value.startsWith('/') ||
    value.startsWith('#')
  );
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= FIELD_LIMITS.messages.email && EMAIL_REGEX.test(trimmed);
}

export function validateAndSanitizePayload(
  collectionName: string,
  raw: Record<string, any>,
  isPartial: boolean
): Record<string, any> {
  const clean: Record<string, any> = {};

  switch (collectionName) {
    case 'news': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.news.title);
        if (!clean.title) throw new Error('News title is required (1–200 characters).');
      }
      if (!isPartial || 'date' in raw) {
        clean.date = cleanString(raw.date, FIELD_LIMITS.news.date);
        if (!clean.date) throw new Error('News date is required (1–60 characters).');
      }
      if (!isPartial || 'excerpt' in raw) {
        clean.excerpt = cleanString(raw.excerpt, FIELD_LIMITS.news.excerpt);
      }
      if (!isPartial || 'content' in raw) {
        clean.content = cleanString(raw.content, FIELD_LIMITS.news.content);
      }
      if (!isPartial || 'category' in raw) {
        if (!NEWS_CATEGORIES.includes(raw.category)) {
          throw new Error(`Invalid news category: ${String(raw.category)}`);
        }
        clean.category = raw.category;
      }
      if ('imageUrl' in raw && raw.imageUrl !== undefined) {
        const url = cleanString(raw.imageUrl, FIELD_LIMITS.news.imageUrl);
        if (!isValidUrlOrRelative(url, true)) {
          throw new Error('News image URL must be an https://, http://, or relative URL.');
        }
        clean.imageUrl = url;
      }
      if ('attachmentUrl' in raw && raw.attachmentUrl !== undefined) {
        const url = cleanString(raw.attachmentUrl, FIELD_LIMITS.news.attachmentUrl);
        if (!isValidUrlOrRelative(url, true)) {
          throw new Error('News attachment URL must be an https://, http://, or relative URL.');
        }
        clean.attachmentUrl = url;
      }
      return clean;
    }

    case 'jobs': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.jobs.title);
        if (!clean.title) throw new Error('Job title is required (1–200 characters).');
      }
      if (!isPartial || 'department' in raw) {
        clean.department = cleanString(raw.department, FIELD_LIMITS.jobs.department);
        if (!clean.department) throw new Error('Department is required (1–120 characters).');
      }
      if (!isPartial || 'employmentType' in raw) {
        if (!EMPLOYMENT_TYPES.includes(raw.employmentType)) {
          throw new Error(`Invalid employment type: ${String(raw.employmentType)}`);
        }
        clean.employmentType = raw.employmentType;
      }
      if (!isPartial || 'deadline' in raw) {
        clean.deadline = cleanString(raw.deadline, FIELD_LIMITS.jobs.deadline);
      }
      if (!isPartial || 'description' in raw) {
        clean.description = cleanString(raw.description, FIELD_LIMITS.jobs.description);
      }
      if (!isPartial || 'requirements' in raw) {
        const arr = Array.isArray(raw.requirements) ? raw.requirements : [];
        clean.requirements = arr
          .map(item => cleanString(item, FIELD_LIMITS.jobs.requirementItemMaxLen))
          .filter(Boolean)
          .slice(0, FIELD_LIMITS.jobs.requirementsMaxItems);
      }
      if ('attachmentUrl' in raw && raw.attachmentUrl !== undefined) {
        const url = cleanString(raw.attachmentUrl, FIELD_LIMITS.jobs.attachmentUrl);
        if (!isValidUrlOrRelative(url, true)) {
          throw new Error('Job attachment URL must be an https://, http://, or relative URL.');
        }
        clean.attachmentUrl = url;
      }
      return clean;
    }

    case 'banners': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.banners.title);
        if (!clean.title) throw new Error('Banner title is required (1–160 characters).');
      }
      if (!isPartial || 'subtitle' in raw) {
        clean.subtitle = cleanString(raw.subtitle, FIELD_LIMITS.banners.subtitle);
      }
      if (!isPartial || 'imageUrl' in raw) {
        const url = cleanString(raw.imageUrl, FIELD_LIMITS.banners.imageUrl);
        if (!isValidUrlOrRelative(url, false)) {
          throw new Error('Banner image URL is required and must be a valid URL (no data URLs).');
        }
        clean.imageUrl = url;
      }
      if (!isPartial || 'ctaText' in raw) {
        clean.ctaText = cleanString(raw.ctaText, FIELD_LIMITS.banners.ctaText);
      }
      if (!isPartial || 'ctaLink' in raw) {
        const url = cleanString(raw.ctaLink, FIELD_LIMITS.banners.ctaLink);
        if (!isValidUrlOrRelative(url, true)) {
          throw new Error('Banner CTA link must be an https://, http://, /, or # link.');
        }
        clean.ctaLink = url;
      }
      if (!isPartial || 'active' in raw) {
        clean.active = Boolean(raw.active);
      }
      if (!isPartial || 'order' in raw) {
        clean.order = clampOrder(raw.order, 0);
      }
      return clean;
    }

    case 'gallery': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.gallery.title);
        if (!clean.title) throw new Error('Gallery title is required (1–200 characters).');
      }
      if (!isPartial || 'category' in raw) {
        if (!GALLERY_CATEGORIES.includes(raw.category)) {
          throw new Error(`Invalid gallery category: ${String(raw.category)}`);
        }
        clean.category = raw.category;
      }
      if (!isPartial || 'imageUrl' in raw) {
        const url = cleanString(raw.imageUrl, FIELD_LIMITS.gallery.imageUrl);
        if (!isValidUrlOrRelative(url, false)) {
          throw new Error('Gallery image URL is required and must be a valid URL (no data URLs).');
        }
        clean.imageUrl = url;
      }
      if (!isPartial || 'caption' in raw) {
        clean.caption = cleanString(raw.caption, FIELD_LIMITS.gallery.caption);
      }
      return clean;
    }

    case 'leadership': {
      if (!isPartial || 'name' in raw) {
        clean.name = cleanString(raw.name, FIELD_LIMITS.leadership.name);
        if (!clean.name) throw new Error('Leader name is required (1–160 characters).');
      }
      if (!isPartial || 'role' in raw) {
        clean.role = cleanString(raw.role, FIELD_LIMITS.leadership.role);
        if (!clean.role) throw new Error('Leader role is required (1–120 characters).');
      }
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.leadership.title);
      }
      if (!isPartial || 'bio' in raw) {
        clean.bio = cleanString(raw.bio, FIELD_LIMITS.leadership.bio);
      }
      if (!isPartial || 'quote' in raw) {
        clean.quote = cleanString(raw.quote, FIELD_LIMITS.leadership.quote);
      }
      if (!isPartial || 'imageUrl' in raw) {
        const url = cleanString(raw.imageUrl, FIELD_LIMITS.leadership.imageUrl);
        if (!isValidUrlOrRelative(url, false)) {
          throw new Error('Leader photo URL is required and must be a valid URL (no data URLs).');
        }
        clean.imageUrl = url;
      }
      if (!isPartial || 'order' in raw) {
        clean.order = clampOrder(raw.order, 0);
      }
      return clean;
    }

    case 'heroSlides': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.heroSlides.title);
      }
      if (!isPartial || 'subtitle' in raw) {
        clean.subtitle = cleanString(raw.subtitle, FIELD_LIMITS.heroSlides.subtitle);
      }
      if (!isPartial || 'tag' in raw) {
        clean.tag = cleanString(raw.tag, FIELD_LIMITS.heroSlides.tag);
      }
      if (!isPartial || 'image' in raw) {
        const url = cleanString(raw.image, FIELD_LIMITS.heroSlides.image);
        if (!isValidUrlOrRelative(url, false)) {
          throw new Error('Hero slide image URL is required and must be a valid URL (no data URLs).');
        }
        clean.image = url;
      }
      if (!isPartial || 'order' in raw) {
        clean.order = clampOrder(raw.order, 0);
      }
      return clean;
    }

    case 'featured_videos': {
      if (!isPartial || 'title' in raw) {
        clean.title = cleanString(raw.title, FIELD_LIMITS.featured_videos.title);
        if (!clean.title) throw new Error('Video title is required (1–200 characters).');
      }
      if (!isPartial || 'youtubeUrl' in raw) {
        const url = cleanString(raw.youtubeUrl, FIELD_LIMITS.featured_videos.youtubeUrl);
        if (!isValidUrlOrRelative(url, false)) {
          throw new Error('Valid YouTube URL is required.');
        }
        clean.youtubeUrl = url;
      }
      if (!isPartial || 'videoId' in raw) {
        const vid = cleanString(raw.videoId, FIELD_LIMITS.featured_videos.videoId);
        if (!vid || !VIDEO_ID_REGEX.test(vid)) {
          throw new Error('Valid YouTube video ID is required.');
        }
        clean.videoId = vid;
      }
      if (!isPartial || 'description' in raw) {
        clean.description = cleanString(raw.description, FIELD_LIMITS.featured_videos.description);
      }
      if (!isPartial || 'featured' in raw) {
        clean.featured = Boolean(raw.featured);
      }
      if (!isPartial || 'order' in raw) {
        clean.order = clampOrder(raw.order, 0);
      }
      if ('thumbnailUrl' in raw && raw.thumbnailUrl !== undefined) {
        const url = cleanString(raw.thumbnailUrl, FIELD_LIMITS.featured_videos.thumbnailUrl);
        if (!isValidUrlOrRelative(url, true)) {
          throw new Error('Thumbnail URL must be a valid URL (no data URLs).');
        }
        clean.thumbnailUrl = url;
      }
      return clean;
    }

    case 'messages': {
      if (isPartial) {
        if ('status' in raw && raw.status !== undefined) {
          if (!MESSAGE_STATUSES.includes(raw.status)) {
            throw new Error(`Invalid message status: ${String(raw.status)}`);
          }
          clean.status = raw.status;
        }
        if ('repliedVia' in raw && raw.repliedVia !== undefined) {
          if (!MESSAGE_CHANNELS.includes(raw.repliedVia)) {
            throw new Error(`Invalid reply channel: ${String(raw.repliedVia)}`);
          }
          clean.repliedVia = raw.repliedVia;
        }
        if ('adminNote' in raw && raw.adminNote !== undefined) {
          clean.adminNote = cleanString(raw.adminNote, FIELD_LIMITS.messages.adminNote);
        }
        if ('handledBy' in raw && raw.handledBy !== undefined) {
          clean.handledBy = cleanString(raw.handledBy, FIELD_LIMITS.messages.handledBy);
        }
        return clean;
      }
      const name = cleanString(raw.name, FIELD_LIMITS.messages.name);
      const email = cleanString(raw.email, FIELD_LIMITS.messages.email);
      const phone = cleanString(raw.phone, FIELD_LIMITS.messages.phone);
      const subject = cleanString(raw.subject, FIELD_LIMITS.messages.subject);
      const message = cleanString(raw.message, FIELD_LIMITS.messages.message);
      const studentName = cleanString(raw.studentName, FIELD_LIMITS.messages.studentName);
      const studentGrade = cleanString(raw.studentGrade, FIELD_LIMITS.messages.studentGrade);
      const referenceCode = cleanString(raw.referenceCode, FIELD_LIMITS.messages.referenceCode);

      if (!name) throw new Error('Please enter your full name.');
      if (email && !validateEmail(email)) throw new Error('Please enter a valid email address.');
      if (!email && phone.length < 9) {
        throw new Error('Please enter either a valid phone number or an email address.');
      }
      if (!message) throw new Error('Please enter your message.');

      clean.name = name;
      clean.email = email;
      clean.phone = phone;
      clean.subject = subject;
      clean.message = message;
      clean.status = 'unread';

      if (referenceCode && /^[A-Z0-9-]+$/.test(referenceCode)) {
        clean.referenceCode = referenceCode;
      }
      if (raw.preferredChannel && MESSAGE_CHANNELS.includes(raw.preferredChannel)) {
        clean.preferredChannel = raw.preferredChannel;
      }
      if (studentName) clean.studentName = studentName;
      if (studentGrade) clean.studentGrade = studentGrade;
      return clean;
    }

    default:
      throw new Error(`Unsupported collection: ${collectionName}`);
  }
}
