export interface NewsItem {
  id: string;
  title: string;
  date: string;
  excerpt: string;
  content: string;
  category: 'Academics' | 'Events' | 'Sports' | 'Announcements' | 'CBC Updates';
  imageUrl?: string;
  attachmentUrl?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface JobPosting {
  id: string;
  title: string;
  department: string;
  employmentType: 'Full-time' | 'Contract' | 'Part-time' | 'Teaching Practice';
  deadline: string;
  description: string;
  requirements: string[];
  attachmentUrl?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface BannerAd {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaText?: string;
  ctaLink?: string;
  active: boolean;
  order: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Events' | 'Facilities' | 'Sports' | 'Academics' | 'Student Life';
  imageUrl: string;
  caption: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface LeadershipProfile {
  id: string;
  name: string;
  role: string;
  title: string;
  bio: string;
  quote: string;
  imageUrl: string;
  order: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: 'General' | 'Admissions' | 'Academics' | 'Boarding & Facilities';
  order: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export type EnquiryChannel = 'whatsapp' | 'sms' | 'call' | 'email';
export type EnquiryStatus = 'unread' | 'read' | 'in_progress' | 'replied' | 'closed';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  referenceCode?: string;
  preferredChannel?: EnquiryChannel;
  studentName?: string;
  studentGrade?: string;
  repliedVia?: EnquiryChannel;
  handledBy?: string;
  adminNote?: string;
  repliedAt?: any;
  senderId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface UsefulLink {
  id: string;
  title: string;
  url: string;
  category: 'Downloads' | 'Portals' | 'Circulars' | 'KICD/CBC';
  order: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface HeroSlide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  tag: string;
  order?: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface FeaturedVideo {
  id: string;
  title: string;
  youtubeUrl: string;
  videoId: string;
  description?: string;
  featured?: boolean;
  order?: number;
  thumbnailUrl?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface WeatherHourlyPoint {
  timeLabel: string;
  temp: number;
  precipProb: number;
  weatherCode: number;
}

export interface WeatherData {
  temperature: number;
  feelsLike?: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  windDirection?: string;
  precipitation?: number;
  precipitationProb: number;
  tempHigh?: number;
  tempLow?: number;
  sunrise?: string;
  sunset?: string;
  updatedAt?: string;
  hourly?: WeatherHourlyPoint[];
  isLive?: boolean;
  altitudeMeters: number;
  altitudeFeet: number;
  locationName: string;
  subCounty: string;
  county: string;
  cloudCover?: number;
  isDay?: boolean;
  weatherCode?: number;
}

export type PathwayName = 'STEM' | 'SOCIAL SCIENCES' | 'ARTS & SPORTS SCIENCE';

export interface ApprovedCombination {
  pathway: PathwayName;
  track: string;
  subjects: string[];
  code: string;
  status: 'Approved';
  recommendedCareers?: string;
}
