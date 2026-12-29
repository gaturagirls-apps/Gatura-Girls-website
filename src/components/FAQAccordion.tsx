import React, { useState, useMemo, useRef } from 'react';
import { ApprovedCombination, FAQItem, PathwayName } from '../types';
import {
  HelpCircle,
  ChevronDown,
  BookOpen,
  GraduationCap,
  CheckCircle2,
  Check,
  FlaskConical,
  Compass,
  Search,
  Sparkles,
  Table as TableIcon,
  LayoutGrid,
  Award,
  ArrowRight,
  X,
  Calculator,
  Trophy,
  Plus,
  SlidersHorizontal
} from 'lucide-react';
import {
  APPROVED_COMBINATIONS,
  PATHWAY_METADATA,
  CORE_FOUNDATION_SUBJECTS,
  ALL_PATHWAY_SUBJECTS
} from '../data/approvedPathways';

export interface CombinationInquiryPayload {
  code: string;
  pathway: string;
  track: string;
  subjects: string[];
}

interface FAQAccordionProps {
  faqs: FAQItem[];
  onInquireCombination?: (combo: CombinationInquiryPayload) => void;
}

interface ScoredCombination {
  combo: ApprovedCombination;
  score: number;
  matchedSubjectIndices: number[];
  matchedTermsCount: number;
  requestedCount: number;
  codeMatch: boolean;
  careerOrMetaMatch: boolean;
  matchLabel: string | null;
  matchTone: 'exact' | 'strong' | 'partial' | 'meta' | null;
}

const STOP_WORDS = new Set(['and', 'or', 'with', 'the', 'for', 'of', 'in', 'a', 'an', 'to']);

const POPULAR_SUBJECTS = [
  'Biology',
  'Chemistry',
  'Physics',
  'Computer Studies',
  'Agriculture',
  'Business Studies',
  'Geography',
  'History & Citizenship',
  'French',
  'Sports & Recreation',
  'Theatre & Film',
  'Media Technology',
  'Literature in English',
  'Home Science',
  'Christian Religious Education',
  'Fasihi ya Kiswahili',
];

const ALL_SUBJECTS_BY_LENGTH = [...ALL_PATHWAY_SUBJECTS].sort((a, b) => b.length - a.length);

const PATHWAY_STYLES: Record<
  PathwayName,
  {
    badge: string;
    tabActive: string;
    tabIdle: string;
    cardBorder: string;
    cardSurface: string;
    iconBg: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  STEM: {
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300/70 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
    tabActive: 'bg-emerald-600 text-white shadow-xs',
    tabIdle: 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300',
    cardBorder: 'border-emerald-500/30 hover:border-emerald-500',
    cardSurface: 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 hover:border-emerald-400 dark:hover:border-emerald-400',
    iconBg: 'bg-emerald-600 text-white',
    icon: FlaskConical,
  },
  'SOCIAL SCIENCES': {
    badge: 'bg-blue-100 text-blue-900 border-blue-300/70 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/30',
    tabActive: 'bg-blue-600 text-white shadow-xs',
    tabIdle: 'text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300',
    cardBorder: 'border-blue-500/30 hover:border-blue-500',
    cardSurface: 'bg-blue-50/70 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 hover:border-blue-400 dark:hover:border-blue-400',
    iconBg: 'bg-blue-600 text-white',
    icon: BookOpen,
  },
  'ARTS & SPORTS SCIENCE': {
    badge: 'bg-amber-100 text-amber-900 border-amber-300/70 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30',
    tabActive: 'bg-amber-600 text-white shadow-xs',
    tabIdle: 'text-slate-600 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300',
    cardBorder: 'border-amber-500/30 hover:border-amber-500',
    cardSurface: 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-400',
    iconBg: 'bg-amber-600 text-white',
    icon: Trophy,
  },
};

function parseQueryTerms(raw: string): string[] {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return [];

  const found: string[] = [];
  let remainder = ` ${trimmed} `;

  // Preserve known multi-word subjects (e.g., "Sports & Recreation", "History & Citizenship")
  for (const subj of ALL_SUBJECTS_BY_LENGTH) {
    const lower = subj.toLowerCase();
    if (lower.includes(' ') || lower.includes('&')) {
      const idx = remainder.indexOf(lower);
      if (idx !== -1) {
        found.push(lower);
        remainder = `${remainder.slice(0, idx)} , ${remainder.slice(idx + lower.length)}`;
      }
    }
  }

  // Split remaining text on commas, semicolons, slashes, "and", or "&"
  const chunks = remainder
    .split(/[,;/]+|\band\b|&/gi)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    const words = chunk
      .split(/\s+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

    if (words.length === 0) continue;

    // If the whole chunk matches a subject or code, keep it intact; otherwise split words
    const wholeMatchesKnown =
      ALL_PATHWAY_SUBJECTS.some((s) => s.toLowerCase().includes(chunk)) ||
      APPROVED_COMBINATIONS.some((c) => c.code.toLowerCase().includes(chunk));

    if (wholeMatchesKnown || words.length === 1) {
      found.push(chunk);
    } else {
      for (const word of words) {
        found.push(word);
      }
    }
  }

  return Array.from(new Set(found));
}

function getLastInputSegment(raw: string): string {
  const parts = raw.split(/[,;/]+|\band\b/gi);
  return (parts[parts.length - 1] ?? '').trim();
}

export const FAQAccordion: React.FC<FAQAccordionProps> = ({ faqs, onInquireCombination }) => {
  // FAQ state
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);
  const [selectedFaqCategory, setSelectedFaqCategory] = useState<string>('All');

  // Pathways & Smart Combination Finder state
  const [selectedPathway, setSelectedPathway] = useState<PathwayName | 'ALL'>('ALL');
  const [selectedTrack, setSelectedTrack] = useState<string>('ALL');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllSubjects, setShowAllSubjects] = useState<boolean>(false);
  const [showAllResults, setShowAllResults] = useState<boolean>(false);
  const [isInputFocused, setIsInputFocused] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'finder' | 'table' | 'cards'>('finder');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const faqCategories = ['All', 'General', 'Admissions', 'Academics', 'Boarding & Facilities'];

  const filteredFaqs = selectedFaqCategory === 'All'
    ? faqs
    : (faqs || []).filter(f => f.category === selectedFaqCategory);

  const toggleFAQ = (id: string) => {
    setOpenFaqId(openFaqId === id ? null : id);
  };

  // Pathway counts
  const stemCount = APPROVED_COMBINATIONS.filter(c => c.pathway === 'STEM').length;
  const socialCount = APPROVED_COMBINATIONS.filter(c => c.pathway === 'SOCIAL SCIENCES').length;
  const artsSportsCount = APPROVED_COMBINATIONS.filter(c => c.pathway === 'ARTS & SPORTS SCIENCE').length;
  const pathwayCount = Object.keys(PATHWAY_METADATA).length;

  const pathwayCounts: Record<PathwayName, number> = {
    STEM: stemCount,
    'SOCIAL SCIENCES': socialCount,
    'ARTS & SPORTS SCIENCE': artsSportsCount,
  };

  // Available tracks based on selected pathway
  const availableTracks = useMemo(() => {
    const tracks = new Set<string>();
    const list = selectedPathway === 'ALL'
      ? APPROVED_COMBINATIONS
      : APPROVED_COMBINATIONS.filter(c => c.pathway === selectedPathway);
    list.forEach(c => tracks.add(c.track));
    return ['ALL', ...Array.from(tracks)];
  }, [selectedPathway]);

  // Autocomplete suggestions while typing in the subject input
  const activeSegment = useMemo(() => getLastInputSegment(searchQuery), [searchQuery]);
  const autocompleteSuggestions = useMemo(() => {
    const seg = activeSegment.toLowerCase();
    if (!seg) return [];
    return ALL_PATHWAY_SUBJECTS.filter(
      (subj) =>
        !selectedSubjects.includes(subj) &&
        subj.toLowerCase().includes(seg)
    ).slice(0, 6);
  }, [activeSegment, selectedSubjects]);

  const parsedTextTerms = useMemo(() => parseQueryTerms(searchQuery), [searchQuery]);
  const hasSearchCriteria = selectedSubjects.length > 0 || parsedTextTerms.length > 0;
  const hasAnyFilter = hasSearchCriteria || selectedPathway !== 'ALL' || selectedTrack !== 'ALL';

  // Ranked combinations based on selected subject tags + typed query + pathway/track filters
  const scoredCombinations = useMemo<ScoredCombination[]>(() => {
    const baseList = APPROVED_COMBINATIONS.filter((combo) => {
      if (selectedPathway !== 'ALL' && combo.pathway !== selectedPathway) return false;
      if (selectedTrack !== 'ALL' && combo.track !== selectedTrack) return false;
      return true;
    });

    if (!hasSearchCriteria) {
      return baseList.map((combo) => ({
        combo,
        score: 0,
        matchedSubjectIndices: [],
        matchedTermsCount: 0,
        requestedCount: 0,
        codeMatch: false,
        careerOrMetaMatch: false,
        matchLabel: null,
        matchTone: null,
      }));
    }

    const exactTerms = selectedSubjects.map((s) => s.toLowerCase());
    const textTerms = parsedTextTerms.filter((t) => !exactTerms.includes(t));
    const allTerms = [...exactTerms, ...textTerms];

    const ranked: ScoredCombination[] = [];

    for (const combo of baseList) {
      const lowerSubjects = combo.subjects.map((s) => s.toLowerCase());
      const lowerCode = combo.code.toLowerCase();
      const lowerPathway = combo.pathway.toLowerCase();
      const lowerTrack = combo.track.toLowerCase();
      const lowerCareers = (combo.recommendedCareers ?? '').toLowerCase();

      const matchedIndicesSet = new Set<number>();
      let exactTagMatches = 0;
      let textSubjectMatches = 0;
      let exactCodeMatch = false;
      let partialCodeMatch = false;
      let careerOrMetaMatch = false;

      // 1. Match selected subject chips (highest precision)
      for (const tag of exactTerms) {
        const idx = lowerSubjects.findIndex((s) => s === tag);
        if (idx !== -1) {
          exactTagMatches += 1;
          matchedIndicesSet.add(idx);
        }
      }

      // 2. Match free-text terms against subjects, code, pathway, track, careers
      for (const term of textTerms) {
        if (lowerCode === term) {
          exactCodeMatch = true;
          continue;
        }
        if (lowerCode.includes(term) && term.length >= 2) {
          partialCodeMatch = true;
        }

        // Prefer matching an unmatched subject first so highlighting is accurate
        let subjIdx = lowerSubjects.findIndex(
          (s, i) => !matchedIndicesSet.has(i) && (s === term || s.includes(term))
        );
        if (subjIdx === -1) {
          subjIdx = lowerSubjects.findIndex((s) => s === term || s.includes(term));
        }

        if (subjIdx !== -1) {
          textSubjectMatches += 1;
          matchedIndicesSet.add(subjIdx);
        } else if (
          lowerCareers.includes(term) ||
          lowerTrack.includes(term) ||
          lowerPathway.includes(term)
        ) {
          careerOrMetaMatch = true;
        }
      }

      const matchedSubjectIndices = Array.from(matchedIndicesSet).sort((a, b) => a - b);
      const matchedTermsCount = exactTagMatches + textSubjectMatches;
      const requestedCount = allTerms.length;

      let score = 0;
      if (exactCodeMatch) score += 200;
      if (partialCodeMatch) score += 60;
      score += exactTagMatches * 22;
      score += textSubjectMatches * 16;
      if (careerOrMetaMatch) score += 8;

      // Bonus when combination satisfies every requested subject
      if (requestedCount > 0 && matchedTermsCount === requestedCount) {
        score += 35;
      }
      // Extra bonus for full 3-of-3 subject match
      if (matchedSubjectIndices.length === combo.subjects.length && matchedTermsCount > 0) {
        score += 18;
      }

      if (score <= 0) continue;

      let matchLabel: string | null = null;
      let matchTone: ScoredCombination['matchTone'] = null;

      if (exactCodeMatch) {
        matchLabel = 'Exact code match';
        matchTone = 'exact';
      } else if (matchedSubjectIndices.length === 3 && exactTagMatches + textSubjectMatches >= 3) {
        matchLabel = '3 of 3 match · Exact';
        matchTone = 'exact';
      } else if (requestedCount > 0 && matchedTermsCount >= requestedCount) {
        matchLabel =
          requestedCount === 1
            ? `Includes your subject`
            : `All ${matchedTermsCount} subjects match`;
        matchTone = 'exact';
      } else if (matchedSubjectIndices.length >= 2) {
        matchLabel = `${matchedSubjectIndices.length} of ${combo.subjects.length} match`;
        matchTone = 'strong';
      } else if (matchedSubjectIndices.length === 1) {
        matchLabel = `1 of ${combo.subjects.length} match`;
        matchTone = 'partial';
      } else if (partialCodeMatch) {
        matchLabel = 'Code match';
        matchTone = 'meta';
      } else if (careerOrMetaMatch) {
        matchLabel = 'Career / track match';
        matchTone = 'meta';
      }

      ranked.push({
        combo,
        score,
        matchedSubjectIndices,
        matchedTermsCount,
        requestedCount,
        codeMatch: exactCodeMatch || partialCodeMatch,
        careerOrMetaMatch,
        matchLabel,
        matchTone,
      });
    }

    return ranked.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.matchedSubjectIndices.length !== a.matchedSubjectIndices.length) {
        return b.matchedSubjectIndices.length - a.matchedSubjectIndices.length;
      }
      return a.combo.code.localeCompare(b.combo.code);
    });
  }, [selectedPathway, selectedTrack, selectedSubjects, parsedTextTerms, hasSearchCriteria]);

  const INITIAL_VISIBLE_RESULTS = 12;
  const visibleFinderResults = showAllResults
    ? scoredCombinations
    : scoredCombinations.slice(0, INITIAL_VISIBLE_RESULTS);
  const hiddenCount = Math.max(0, scoredCombinations.length - visibleFinderResults.length);

  const toggleSubjectChip = (subject: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
    setShowAllResults(false);
  };

  const addSuggestedSubject = (subject: string) => {
    setSelectedSubjects((prev) => (prev.includes(subject) ? prev : [...prev, subject]));
    // Remove only the last typed segment if user entered comma-separated terms
    const parts = searchQuery.split(/[,;/]+/);
    if (parts.length > 1) {
      parts.pop();
      setSearchQuery(parts.map((p) => p.trim()).filter(Boolean).join(', '));
    } else {
      setSearchQuery('');
    }
    setShowAllResults(false);
    searchInputRef.current?.focus();
  };

  const resetAllFilters = () => {
    setSelectedPathway('ALL');
    setSelectedTrack('ALL');
    setSelectedSubjects([]);
    setSearchQuery('');
    setShowAllResults(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && autocompleteSuggestions.length > 0 && activeSegment.length >= 2) {
      e.preventDefault();
      addSuggestedSubject(autocompleteSuggestions[0]);
    } else if (e.key === 'Backspace' && !searchQuery && selectedSubjects.length > 0) {
      setSelectedSubjects((prev) => prev.slice(0, -1));
    }
  };

  const handleApplyCombo = (code: string) => {
    const combo = APPROVED_COMBINATIONS.find((c) => c.code === code);
    if (combo && onInquireCombination) {
      onInquireCombination({
        code: combo.code,
        pathway: combo.pathway,
        track: combo.track,
        subjects: combo.subjects,
      });
    }
    const elem = document.getElementById('contact');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const getMatchBadgeClass = (tone: ScoredCombination['matchTone']) => {
    switch (tone) {
      case 'exact':
        return 'bg-emerald-600 text-white';
      case 'strong':
        return 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/25 dark:text-emerald-200 dark:border-emerald-500/40';
      case 'partial':
        return 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40';
      default:
        return 'bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
    }
  };

  const quickPickList = showAllSubjects ? ALL_PATHWAY_SUBJECTS : POPULAR_SUBJECTS;

  const renderResultCard = (item: ScoredCombination) => {
    const { combo, matchedSubjectIndices, matchLabel, matchTone } = item;
    const style = PATHWAY_STYLES[combo.pathway];
    const maths = PATHWAY_METADATA[combo.pathway].mathematics;
    const matchedSet = new Set(matchedSubjectIndices);

    return (
      <div
        key={combo.code}
        className={`p-5 rounded-2xl bg-white dark:bg-slate-900/90 border ${style.cardBorder} shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4`}
      >
        <div className="space-y-3">
          {/* Top row: Code + Match indicator + Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-emerald-400 border border-slate-300 dark:border-slate-700">
                {combo.code}
              </span>
              {matchLabel && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${getMatchBadgeClass(matchTone)}`}>
                  <Check className="w-3 h-3" />
                  <span>{matchLabel}</span>
                </span>
              )}
            </div>
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 shrink-0">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>{combo.status}</span>
            </span>
          </div>

          {/* Pathway + Track + Maths */}
          <div>
            <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${style.badge}`}>
              {combo.pathway}
            </span>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono mt-1.5">
              Track: {combo.track}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              <Calculator className="w-3 h-3" />
              {maths} (core)
            </p>
          </div>

          {/* Subject chips — matched subjects highlighted */}
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              3 Pathway Subjects:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {combo.subjects.map((subj, idx) => {
                const isMatched = matchedSet.has(idx);
                return (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                      isMatched
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100 dark:border-emerald-400/60 ring-1 ring-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isMatched && <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-300 shrink-0" />}
                    <span>{subj}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Career guidance */}
          {combo.recommendedCareers && (
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300">
              <span className="font-bold text-slate-900 dark:text-slate-100">Leads to:</span> {combo.recommendedCareers}
            </div>
          )}
        </div>

        {/* Inquire button */}
        <button
          onClick={() => handleApplyCombo(combo.code)}
          className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white dark:bg-slate-800 dark:hover:bg-emerald-600 font-bold text-xs transition-colors shadow-2xs"
        >
          <span>Inquire for Combination {combo.code}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <section id="about" className="surface-base py-24 transition-colors relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {/* ======================================================== */}
        {/* SECTION 1: ABOUT ST. TERESA GATURA & CBC OVERVIEW         */}
        {/* ======================================================== */}
        <div className="mb-20 space-y-12">

          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="eyebrow">
              <BookOpen className="w-4 h-4" />
              <span>Academic Curriculum & Senior Secondary</span>
            </div>
            <h2 className="section-title">
              A Beacon of Girls' <em>Education</em> in Kenya
            </h2>
            <span className="section-rule" aria-hidden="true" />
            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg font-light leading-relaxed">
              Founded on Christian foundation principles, St. Teresa Gatura Girls Senior School provides a transformative academic environment where young women excel in sciences, humanities, sports, creative arts, leadership, and moral discipline.
            </p>
          </div>

          {/* CBC Senior Secondary Curriculum Framework Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

            {/* Card 1: 3 Approved CBC Pathways */}
            <div className="p-8 rounded-3xl bg-white dark:bg-slate-900/90 text-slate-900 dark:text-white border border-emerald-500/30 dark:border-emerald-500/40 shadow-sm hover:shadow-md transition-all space-y-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-emerald-700 dark:bg-emerald-600 text-white font-extrabold text-[10px] uppercase tracking-wider px-3.5 py-1.5 rounded-bl-xl shadow-sm">
                Grade 10–12 CBC Accredited
              </div>

              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  <Award className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">CBC Senior Secondary Pathways</h3>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">{pathwayCount} Approved Pathways • {APPROVED_COMBINATIONS.length} Combinations</p>
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-light">
                Nationally accredited senior secondary curriculum offering all three CBC pathways to nurture every learner's strengths and career aspirations:
              </p>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>STEM Pathway:</strong> {stemCount} Approved Pure & Applied Sciences combinations, taking <strong>Advanced Mathematics</strong>.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span><strong>Social Sciences Pathway:</strong> {socialCount} Approved Humanities, Business Studies & Languages combinations, taking <strong>Essential Mathematics</strong>.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span><strong>Arts & Sports Science Pathway:</strong> {artsSportsCount} Approved Sports combinations (Theatre & Film, Media Technology, French & General Science), taking <strong>Essential Mathematics</strong>.</span>
                </li>
              </ul>
            </div>

            {/* Card 2: Compulsory Core Foundation Subjects & Values */}
            <div className="p-8 rounded-3xl bg-slate-50 dark:bg-slate-900/80 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all space-y-5">
              <div className="flex items-center space-x-3">
                <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  <GraduationCap className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">Core Foundation & Holistic Development</h3>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">Compulsory Subjects & Life Competencies</p>
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-light">
                Every Grade 10–12 learner completes national core foundation subjects that foster ethical leadership, digital literacy, and civic responsibility:
              </p>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Mathematics & Languages:</strong> Mathematics (Advanced for STEM; Essential for Social Sciences & Arts & Sports Science), English, Kiswahili.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Digital Literacy & Technology:</strong> ICT competencies and hands-on digital research.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Physical Health & Service:</strong> Physical Education (PE) and Community Service Learning (CSL).</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Strong Christian moral grounding, leadership opportunities, and nurturing personal talents.</span>
                </li>
              </ul>
            </div>

          </div>

        </div>

        {/* ======================================================== */}
        {/* SECTION 2: INTERACTIVE SUBJECT COMBINATION FINDER         */}
        {/* ======================================================== */}
        <div id="pathways" className="mb-24 scroll-mt-24">

          <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6 mb-8">

            {/* Header & Stats */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-200 dark:border-slate-800 pb-6">
              <div className="space-y-2">
                <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Official KICD & Ministry of Education Approved</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  Find Your Subject Combination
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl font-light">
                  Type or tap the subjects you are interested in (for example, <strong>Physics, Computer</strong> or <strong>Sports, French</strong>) and we will instantly show the closest approved combinations across all {pathwayCount} pathways.
                </p>
              </div>

              {/* Accreditation Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-center">
                  <p className="text-xl font-black text-emerald-700 dark:text-emerald-400">{pathwayCount}</p>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">Pathways</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-center">
                  <p className="text-xl font-black text-blue-700 dark:text-blue-400">{APPROVED_COMBINATIONS.length}</p>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">Combinations</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-center">
                  <p className="text-xl font-black text-amber-700 dark:text-amber-400">100%</p>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">Approved</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-center">
                  <p className="text-xl font-black text-emerald-700 dark:text-emerald-400">6</p>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase">Core Subjects</p>
                </div>
              </div>
            </div>

            {/* Smart Search Bar + Quick-Pick Subject Chips */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 dark:from-slate-950/80 dark:via-slate-900 dark:to-slate-950/60 border border-emerald-200/80 dark:border-emerald-500/25 space-y-4">
              <div className="relative">
                <label htmlFor="subject-finder-input" className="sr-only">
                  Type subjects, combination code, or career interest
                </label>
                <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-emerald-700 dark:text-emerald-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  id="subject-finder-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowAllResults(false);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setTimeout(() => setIsInputFocused(false), 150)}
                  placeholder="Type your subjects (e.g. Biology, Chemistry or French, Sports, Theatre) or a code like AS2034..."
                  className="w-full pl-12 pr-11 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-emerald-300/80 dark:border-emerald-500/40 text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800"
                    aria-label="Clear search text"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {/* Instant Autocomplete Suggestions */}
                {isInputFocused && autocompleteSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
                    <div className="px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800">
                      Click or press Enter to add subject
                    </div>
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {autocompleteSuggestions.map((subj) => (
                        <li key={subj}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              addSuggestedSubject(subj);
                            }}
                            className="w-full px-4 py-2.5 flex items-center justify-between text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition-colors"
                          >
                            <span>{subj}</span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Selected Subjects Tags */}
              {selectedSubjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Your subjects:
                  </span>
                  {selectedSubjects.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => toggleSubjectChip(subj)}
                      className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-xs hover:bg-emerald-700 transition-colors"
                    >
                      <span>{subj}</span>
                      <X className="w-3.5 h-3.5 opacity-90" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects([])}
                    className="text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline ml-1"
                  >
                    Clear subjects
                  </button>
                </div>
              )}

              {/* Quick-Pick Subject Chips */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Or tap subjects to match:
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllSubjects((prev) => !prev)}
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    {showAllSubjects ? 'Show fewer subjects' : `Show all ${ALL_PATHWAY_SUBJECTS.length} subjects`}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickPickList.map((subj) => {
                    const active = selectedSubjects.includes(subj);
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => toggleSubjectChip(subj)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500 hover:text-emerald-800 dark:hover:text-emerald-300'
                        }`}
                      >
                        {active ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3 opacity-60" />}
                        <span>{subj}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Pathway Tabs + View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => { setSelectedPathway('ALL'); setSelectedTrack('ALL'); setShowAllResults(false); }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    selectedPathway === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All Pathways ({APPROVED_COMBINATIONS.length})
                </button>
                {(Object.values(PATHWAY_METADATA)).map((meta) => {
                  const style = PATHWAY_STYLES[meta.id];
                  const Icon = style.icon;
                  const isActive = selectedPathway === meta.id;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => { setSelectedPathway(meta.id); setSelectedTrack('ALL'); setShowAllResults(false); }}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${
                        isActive ? style.tabActive : style.tabIdle
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.shortName} ({pathwayCounts[meta.id]})</span>
                    </button>
                  );
                })}
              </div>

              {/* View Switcher: Finder / Table / Cards */}
              <div className="flex items-center space-x-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setViewMode('finder')}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                    viewMode === 'finder'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Smart Combination Finder"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Finder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Full Table View"
                >
                  <TableIcon className="w-3.5 h-3.5" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all ${
                    viewMode === 'cards'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="All Cards View"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Cards</span>
                </button>
              </div>
            </div>

            {/* Optional Track Filter & Active Results Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-2">
                {viewMode === 'finder' && !hasAnyFilter ? (
                  <span>Choose a subject above, pick a pathway below, or open the full table.</span>
                ) : (
                  <span>
                    Showing <strong>{scoredCombinations.length}</strong>{' '}
                    {hasSearchCriteria ? 'closest matching' : 'approved'}{' '}
                    {scoredCombinations.length === 1 ? 'combination' : 'combinations'}
                    {hasSearchCriteria && ' (ranked best match first)'}
                  </span>
                )}
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-emerald-700 dark:text-emerald-400 hover:underline font-bold text-xs"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <label htmlFor="track-filter" className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Track:
                </label>
                <select
                  id="track-filter"
                  value={selectedTrack}
                  onChange={(e) => { setSelectedTrack(e.target.value); setShowAllResults(false); }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {availableTracks.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr === 'ALL' ? 'All Tracks' : tr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* ============================================== */}
            {/* VIEW A: SMART FINDER (DEFAULT)                  */}
            {/* ============================================== */}
            {viewMode === 'finder' && !hasAnyFilter && (
              <div className="space-y-6 pt-1">
                {/* 3 Pathway Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(Object.values(PATHWAY_METADATA)).map((meta) => {
                    const style = PATHWAY_STYLES[meta.id];
                    const Icon = style.icon;
                    const count = pathwayCounts[meta.id];
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        onClick={() => {
                          setSelectedPathway(meta.id);
                          setSelectedTrack('ALL');
                          setShowAllResults(false);
                        }}
                        className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 group ${style.cardSurface}`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs ${style.iconBg}`}>
                              <Icon className="w-5 h-5" />
                            </span>
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${style.badge}`}>
                              {count} Combinations
                            </span>
                          </div>
                          <div>
                            <h4 className="text-base font-black text-slate-900 dark:text-white">
                              {meta.shortName}
                            </h4>
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                              {meta.tagline}
                            </p>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {meta.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/10">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            <Calculator className="w-3 h-3" />
                            {meta.mathematics}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white group-hover:translate-x-0.5 transition-transform">
                            Explore
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Quick browse-all trigger */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <Compass className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>
                      Prefer to scan the complete list? View all <strong>{APPROVED_COMBINATIONS.length} approved combinations</strong> side by side.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 hover:border-emerald-500 text-xs font-bold transition-colors"
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                    <span>Browse full table ({APPROVED_COMBINATIONS.length})</span>
                  </button>
                </div>
              </div>
            )}

            {/* Finder Results Grid (when user searches, picks subjects, or selects a pathway/track) */}
            {viewMode === 'finder' && hasAnyFilter && scoredCombinations.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleFinderResults.map(renderResultCard)}
                </div>
                {hiddenCount > 0 && (
                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAllResults(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold border border-slate-300 dark:border-slate-700 transition-colors"
                    >
                      <span>Show {hiddenCount} more matching combinations</span>
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ============================================== */}
            {/* VIEW B: OFFICIAL TABLE VIEW                     */}
            {/* ============================================== */}
            {viewMode === 'table' && scoredCombinations.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 shadow-2xs overflow-hidden">
                {/* Mobile: compact stacked list */}
                <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-700">
                  {scoredCombinations.map((item) => {
                    const { combo, matchedSubjectIndices, matchLabel, matchTone } = item;
                    const style = PATHWAY_STYLES[combo.pathway];
                    const maths = PATHWAY_METADATA[combo.pathway].mathematics;
                    const matchedSet = new Set(matchedSubjectIndices);

                    return (
                      <div key={combo.code} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-emerald-300 border border-slate-300 dark:border-slate-700 shrink-0">
                              {combo.code}
                            </span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border truncate ${style.badge}`}>
                              {combo.pathway}
                            </span>
                            {matchLabel && (
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${getMatchBadgeClass(matchTone)}`}>
                                {matchLabel}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/70 shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                            <span>{combo.status}</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          <span className="font-mono text-slate-600 dark:text-slate-300">{combo.track}</span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                            <Calculator className="w-3 h-3 shrink-0" />
                            {maths}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {combo.subjects.map((subj, idx) => {
                            const isMatched = matchedSet.has(idx);
                            return (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                                  isMatched
                                    ? 'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100 dark:border-emerald-400/60'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {isMatched && <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />}
                                {subj}
                              </span>
                            );
                          })}
                        </div>

                        {combo.recommendedCareers && (
                          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                            <span className="font-bold text-slate-800 dark:text-slate-100">Leads to:</span> {combo.recommendedCareers}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => handleApplyCombo(combo.code)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-colors"
                        >
                          <span>Inquire about {combo.code}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 uppercase font-black tracking-wider text-[11px]">
                        <th className="py-3.5 px-4 font-bold">Pathway</th>
                        <th className="py-3.5 px-4 font-bold">Track</th>
                        <th className="py-3.5 px-4 font-bold">Subject Combination</th>
                        <th className="py-3.5 px-4 font-bold text-center">Code</th>
                        <th className="py-3.5 px-4 font-bold text-center">Status</th>
                        <th className="py-3.5 px-4 font-bold text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80">
                      {scoredCombinations.map((item) => {
                        const { combo, matchedSubjectIndices, matchLabel, matchTone } = item;
                        const style = PATHWAY_STYLES[combo.pathway];
                        const maths = PATHWAY_METADATA[combo.pathway].mathematics;
                        const matchedSet = new Set(matchedSubjectIndices);

                        return (
                          <tr
                            key={combo.code}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors group"
                          >
                            <td className="py-3.5 px-4 font-bold whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold border ${style.badge}`}>
                                {combo.pathway}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono">
                                {combo.track}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-slate-900 dark:text-slate-100 font-medium">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                  <Calculator className="w-3 h-3" />
                                  {maths}
                                </span>
                                {combo.subjects.map((subj, idx) => {
                                  const isMatched = matchedSet.has(idx);
                                  return (
                                    <span
                                      key={idx}
                                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${
                                        isMatched
                                          ? 'bg-emerald-100 text-emerald-950 border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100 dark:border-emerald-400/60'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      {isMatched && <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />}
                                      {subj}
                                    </span>
                                  );
                                })}
                                {matchLabel && (
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${getMatchBadgeClass(matchTone)}`}>
                                    {matchLabel}
                                  </span>
                                )}
                              </div>
                              {combo.recommendedCareers && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-1 group-hover:line-clamp-none">
                                  Leads to: {combo.recommendedCareers}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span className="inline-block px-2.5 py-1 rounded-lg font-mono font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-emerald-300 border border-slate-300 dark:border-slate-700">
                                {combo.code}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/70">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                                <span>{combo.status}</span>
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleApplyCombo(combo.code)}
                                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all hover:scale-105"
                                title={`Inquire about combination ${combo.code}`}
                              >
                                <span>Inquire</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ============================================== */}
            {/* VIEW C: CARDS GRID VIEW                         */}
            {/* ============================================== */}
            {viewMode === 'cards' && scoredCombinations.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {scoredCombinations.map(renderResultCard)}
              </div>
            )}

            {/* Empty State */}
            {scoredCombinations.length === 0 && hasAnyFilter && (
              <div className="p-10 text-center rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <Search className="w-8 h-8 text-slate-400 mx-auto" />
                <h4 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  No matching approved combinations found
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Try removing one subject filter, searching a single subject (like &ldquo;Sports&rdquo;, &ldquo;Physics&rdquo;, or &ldquo;French&rdquo;), or switching to All Pathways.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {selectedPathway !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => { setSelectedPathway('ALL'); setSelectedTrack('ALL'); }}
                      className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 font-bold text-xs"
                    >
                      Search all 3 pathways
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                  >
                    Reset all filters
                  </button>
                </div>
              </div>
            )}

            {/* Core Foundation Ribbon */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Compass className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Compulsory Core Subjects (Taken alongside any approved 3-subject combination)
                  </span>
                </div>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                  Total curriculum: 6 Core + 3 Pathway Subjects = 9 Subjects
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {CORE_FOUNDATION_SUBJECTS.map((subj) => (
                  <span
                    key={subj.code}
                    className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl text-xs font-medium bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-2xs"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{subj.name}</span>
                  </span>
                ))}
              </div>

              {/* 3-Column Mathematics Requirement Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {(Object.values(PATHWAY_METADATA)).map((meta) => (
                  <div
                    key={meta.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 ${meta.accentBg} ${meta.borderColor}`}
                  >
                    <Calculator className="mt-0.5 h-4 w-4 shrink-0 text-slate-700 dark:text-slate-200" />
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <strong className="text-slate-900 dark:text-white">{meta.mathematics}</strong>
                      {' '}for the <strong>{meta.shortName}</strong> pathway.
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                After the core subjects, each learner chooses <strong>3 subjects</strong> from the combinations approved for her pathway.
              </p>
            </div>

          </div>

        </div>

        {/* ======================================================== */}
        {/* SECTION 3: FREQUENTLY ASKED QUESTIONS (FAQ) ACCORDION     */}
        {/* ======================================================== */}
        <div className="max-w-4xl mx-auto pt-8 border-t border-slate-200 dark:border-slate-800">

          <div className="text-center mb-8 space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase">
              <HelpCircle className="w-4 h-4" />
              <span>Frequently Asked Questions</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Admissions & General Enquiries</h3>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {faqCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedFaqCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  selectedFaqCategory === cat
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Accordion List */}
          <div className="space-y-4">
            {filteredFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 shadow-2xs transition-all"
                >
                  <button
                    onClick={() => toggleFAQ(faq.id)}
                    className="w-full flex items-center justify-between p-5 text-left font-semibold text-base text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 focus:outline-none"
                  >
                    <span className="pr-4">{faq.question}</span>
                    <ChevronDown className={`w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-sm text-slate-700 dark:text-slate-200 leading-relaxed border-t border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
};