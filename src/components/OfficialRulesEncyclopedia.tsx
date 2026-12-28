import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { toArabicDigits } from '../utils/storage';

export interface OfficialRuleSection {
  id: string;
  index: number;
  title: string;
  content: string;
  searchText: string;
}

const RULES_MD_URL = '/assets/aistudio/all-game-rules_af171ae4.md';

let cachedSections: OfficialRuleSection[] | null = null;
let inFlightFetch: Promise<OfficialRuleSection[]> | null = null;

function parseRulesMarkdown(markdown: string): OfficialRuleSection[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const sections: OfficialRuleSection[] = [];
  let currentTitle: string | null = null;
  let currentBody: string[] = [];

  const flush = () => {
    if (!currentTitle) return;
    const trimmedTitle = currentTitle.trim();
    if (trimmedTitle === 'الفهرس' || trimmedTitle.length === 0) {
      currentTitle = null;
      currentBody = [];
      return;
    }
    const content = currentBody.join('\n').replace(/(\n---\s*)+$/g, '').trim();
    if (content.length > 0) {
      sections.push({
        id: `rule-${sections.length + 1}`,
        index: sections.length + 1,
        title: trimmedTitle,
        content,
        searchText: `${trimmedTitle} ${content}`.toLowerCase(),
      });
    }
    currentTitle = null;
    currentBody = [];
  };

  for (const line of lines) {
    if (line.startsWith('## ')) {
      flush();
      currentTitle = line.slice(3).trim();
    } else if (currentTitle !== null) {
      currentBody.push(line);
    }
  }
  flush();
  return sections;
}

async function loadOfficialRules(): Promise<OfficialRuleSection[]> {
  if (cachedSections) return cachedSections;
  if (!inFlightFetch) {
    inFlightFetch = fetch(RULES_MD_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        cachedSections = parseRulesMarkdown(text);
        return cachedSections;
      })
      .catch((err) => {
        inFlightFetch = null;
        throw err;
      });
  }
  return inFlightFetch;
}

const GAME_ID_TO_KEYWORDS: Record<string, string[]> = {
  tarneeb: ['قوانين طرنيب'],
  'tarneeb-41': ['قوانين طرنيب', '400', 'طرنيب مصراوي'],
  'tarneeb-syrian': ['قوانين طرنيب'],
  trix: ['قوانين تركس'],
  'trix-complex': ['قوانين تركس كمبلكس'],
  'complex-cc': ['cc قوانين كمبلكس', 'كمبلكس'],
  baloot: ['قوانين بلوت'],
  'hand-rummy': ['قوانين هاند'],
  'hand-saudi': ['قوانين هاند سعودي'],
  banakil: ['قوانين البناكل'],
  pinochle: ['قوانين البناكل'],
  'mor-mork': ['قوانين مور'],
  'kout-bo-6': ['قوانين كوت بو 4'],
  estimation: ['قوانين إستميشن'],
  'bint-al-sbeet': ['قوانين ليخة'],
  basra: ['قوانين باصرة'],
  uno: ['قوانين أونو'],
  'uno-plus': ['قوانين أونو بلس'],
  ronda: ['قوانين روندا'],
  concan: ['قوانين لعبة الكونكان'],
  buraco: ['بوراكو'],
  chess: ['قوانين الشطرنج'],
  checkers: ['قوانين دامة'],
  domino: ['قوانين دومينو'],
  'domino-team': ['قوانين دومينو شراكة'],
  'domino-azneef': ['أزنيف'],
  backgammon: ['قوانين شيش بيش', 'طاولة ٣١'],
  mahbousa: ['قوانين محبوسة'],
  'tawla-31': ['طاولة ٣١'],
  ludo: ['قوانين لودو'],
  jackaroo: ['قوانين جاكارو'],
  'jackaroo-complex': ['قوانين جاكارو كمبلكس'],
  snakes: ['السلم والحية'],
  minesweeper: ['كانسة الألغام'],
  solitaire: ['قوانين سوليتير'],
  'spider-solitaire': ['سبايدر سوليتير'],
  billiards: ['البلياردو'],
  'okey-basic': ['أوكي (Okey Basic)'],
  'okey-101': ['101 أوكي'],
  'saudi-deal': ['سعودي ديل'],
  'monopoly-deal': ['مونوبو ديل', 'بنك الحظ كروت'],
  'al-shayeb': ['قوانين الشايب'],
  mafia: ['مافيا'],
  tanj: ['قوانين طنج'],
};

function findBestSectionId(
  sections: OfficialRuleSection[],
  gameId?: string,
  gameTitle?: string
): string | null {
  if (sections.length === 0) return null;

  if (gameId) {
    const keywords = GAME_ID_TO_KEYWORDS[gameId];
    if (keywords) {
      for (const kw of keywords) {
        const lower = kw.toLowerCase();
        const exact = sections.find((s) => s.title.toLowerCase() === lower);
        if (exact) return exact.id;
        const partial = sections.find((s) => s.title.toLowerCase().includes(lower));
        if (partial) return partial.id;
      }
    }
  }

  if (gameTitle) {
    const normalized = gameTitle
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const direct = sections.find(
      (s) =>
        s.title.toLowerCase().includes(normalized) ||
        normalized.includes(s.title.replace('قوانين ', '').replace('لعبة ', '').toLowerCase())
    );
    if (direct) return direct.id;

    const tokens = normalized.split(' ').filter((t) => t.length >= 3);
    if (tokens.length > 0) {
      let best: { id: string; score: number } | null = null;
      for (const s of sections) {
        const titleLow = s.title.toLowerCase();
        const score = tokens.reduce((acc, tk) => (titleLow.includes(tk) ? acc + 1 : acc), 0);
        if (score > 0 && (!best || score > best.score)) {
          best = { id: s.id, score };
        }
      }
      if (best) return best.id;
    }
  }

  return null;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-extrabold text-[#FDE68A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`i-${keyIdx++}`} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMarkdownBlocks(content: string): React.ReactNode[] {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed === '---') {
      blocks.push(<hr key={`hr-${blockKey++}`} className="border-white/10 my-4" />);
      i++;
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      blocks.push(
        <h4
          key={`h4-${blockKey++}`}
          className="font-display text-sm font-extrabold text-emerald-300 mt-4 mb-1.5"
        >
          {renderInlineMarkdown(trimmed.slice(5).trim())}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h3
          key={`h3-${blockKey++}`}
          className="font-display text-base font-extrabold text-[#F5C542] mt-5 mb-2 pb-1 border-b border-[#D99B26]/25"
        >
          {renderInlineMarkdown(trimmed.slice(4).trim())}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`q-${blockKey++}`}
          className="my-3 border-r-2 border-[#D99B26] bg-[#D99B26]/8 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"
        >
          {renderInlineMarkdown(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Pipe-delimited Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && lines[i + 1].includes('---')) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(trimmed);
      i += 2; // Skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${blockKey++}`}
          className="my-3 overflow-x-auto rounded-xl border border-white/10 bg-[#0B1117]/80"
        >
          <table className="w-full min-w-[320px] text-right text-xs sm:text-sm border-collapse">
            <thead className="bg-[#1A2430] text-[#FDE68A]">
              <tr>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 font-extrabold border-b border-white/10 whitespace-nowrap"
                  >
                    {renderInlineMarkdown(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-white/[0.02]' : ''}>
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-slate-200 border-b border-white/5 align-top leading-relaxed"
                    >
                      {renderInlineMarkdown(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="my-2.5 space-y-1.5 pr-4 list-disc marker:text-[#E9AE3B] text-xs sm:text-sm text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${blockKey++}`} className="my-2.5 space-y-1.5 pr-5 list-decimal marker:text-emerald-400 marker:font-bold text-xs sm:text-sm text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gather contiguous normal lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('>') &&
      lines[i].trim() !== '---' &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${blockKey++}`} className="my-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
        {renderInlineMarkdown(paraLines.join(' '))}
      </p>
    );
  }

  return blocks;
}

interface OfficialRulesEncyclopediaProps {
  variant?: 'embedded' | 'modal';
  open?: boolean;
  initialGameId?: string;
  initialGameTitle?: string;
  onClose?: () => void;
}

export const OfficialRulesEncyclopedia: React.FC<OfficialRulesEncyclopediaProps> = ({
  variant = 'embedded',
  open = true,
  initialGameId,
  initialGameTitle,
  onClose,
}) => {
  const [sections, setSections] = useState<OfficialRuleSection[]>(cachedSections ?? []);
  const [loading, setLoading] = useState(!cachedSections);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);

  useEffect(() => {
    if (variant === 'modal' && !open) return;
    let cancelled = false;
    setLoading(!cachedSections);
    setError(null);
    loadOfficialRules()
      .then((loaded) => {
        if (cancelled) return;
        setSections(loaded);
        setLoading(false);
        setSelectedId((prev) => {
          const matched = findBestSectionId(loaded, initialGameId, initialGameTitle);
          if (matched) return matched;
          if (prev && loaded.some((s) => s.id === prev)) return prev;
          return loaded[0]?.id ?? null;
        });
      })
      .catch(() => {
        if (cancelled) return;
        setError('تعذّر تحميل ملف القوانين الرسمية حالياً.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [variant, open, initialGameId, initialGameTitle]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter((s) => s.searchText.includes(q));
  }, [sections, query]);

  const activeSection = useMemo(() => {
    return (
      filteredSections.find((s) => s.id === selectedId) ??
      sections.find((s) => s.id === selectedId) ??
      filteredSections[0] ??
      sections[0] ??
      null
    );
  }, [filteredSections, sections, selectedId]);

  const renderedBlocks = useMemo(() => {
    if (!activeSection) return [];
    return renderMarkdownBlocks(activeSection.content);
  }, [activeSection]);

  if (variant === 'modal' && !open) return null;

  const panelContent = (
    <div
      className={`bg-[#131B24] border border-[#D99B26]/35 rounded-2xl overflow-hidden flex flex-col ${
        variant === 'modal'
          ? 'w-full max-w-5xl max-h-[90dvh] shadow-2xl'
          : 'w-full max-h-[78dvh]'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gradient-to-l from-[#1A2532] to-[#0B1117] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D99B26]/15 border border-[#D99B26]/40 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-[#F5C542]" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
              موسوعة القوانين الرسمية الكاملة
            </h3>
            <p className="text-[11px] text-slate-400">
              {sections.length > 0
                ? `${toArabicDigits(sections.length)} دليل قواعد كامل ومفصّل للألعاب`
                : 'المرجع الرسمي الكامل لقواعد الألعاب'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-64 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن لعبة أو قاعدة..."
              className="w-full pr-9 pl-3 py-1.5 rounded-lg bg-[#0B1117] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:border-[#D99B26]"
            />
          </div>
          {variant === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق موسوعة القوانين"
              className="p-2 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-white/15 text-slate-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Loading / Error */}
      {loading && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-16 text-slate-300">
          <Loader2 className="w-6 h-6 animate-spin text-[#F5C542]" />
          <p className="text-xs sm:text-sm font-bold">جاري تحميل موسوعة القوانين الرسمية...</p>
        </div>
      )}

      {!loading && error && (
        <div className="flex-1 flex items-center justify-center py-16 px-4 text-center">
          <p className="text-sm text-rose-300 font-bold">{error}</p>
        </div>
      )}

      {/* Content */}
      {!loading && !error && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Mobile Dropdown Selector */}
          <div className="lg:hidden border-b border-white/10 bg-[#0B1117]/80 px-3 py-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileListOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#131B24] border border-white/10 text-xs font-extrabold text-white"
            >
              <span className="truncate">
                {activeSection
                  ? `${toArabicDigits(activeSection.index)}. ${activeSection.title}`
                  : 'اختر اللعبة'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#E9AE3B] transition-transform shrink-0 ${
                  mobileListOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileListOpen && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-white/10 bg-[#131B24] divide-y divide-white/5">
                {filteredSections.map((section) => {
                  const active = activeSection?.id === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(section.id);
                        setMobileListOpen(false);
                      }}
                      className={`w-full text-right px-3 py-2 text-xs font-bold flex items-center gap-2 ${
                        active
                          ? 'bg-[#D99B26]/20 text-[#FDE68A]'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {toArabicDigits(section.index)}
                      </span>
                      <span className="truncate">{section.title}</span>
                    </button>
                  );
                })}
                {filteredSections.length === 0 && (
                  <p className="p-3 text-xs text-slate-400 text-center">لا توجد نتائج مطابقة.</p>
                )}
              </div>
            )}
          </div>

          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:flex-col w-72 shrink-0 border-l border-white/10 bg-[#0B1117]/70 min-h-0">
            <div className="px-3 py-2 border-b border-white/10 text-[11px] font-bold text-slate-400 flex items-center justify-between">
              <span>قائمة الألعاب</span>
              <span className="font-mono text-[#E9AE3B]">
                {toArabicDigits(filteredSections.length)}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredSections.map((section) => {
                const active = activeSection?.id === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setSelectedId(section.id)}
                    className={`w-full text-right px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
                      active
                        ? 'bg-[#D99B26] text-[#0B1117]'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono text-[10px] shrink-0 ${
                        active ? 'text-[#0B1117]/70' : 'text-slate-500'
                      }`}
                    >
                      {toArabicDigits(section.index)}.
                    </span>
                    <span className="truncate">{section.title}</span>
                  </button>
                );
              })}
              {filteredSections.length === 0 && (
                <p className="p-4 text-xs text-slate-400 text-center">
                  لا توجد نتائج مطابقة للبحث.
                </p>
              )}
            </div>
          </aside>

          {/* Rule Document Body */}
          <article className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-[#0B1117]/40">
            {activeSection ? (
              <div className="max-w-3xl mx-auto">
                <div className="mb-4 pb-3 border-b border-[#D99B26]/35">
                  <span className="text-[11px] font-bold text-[#E9AE3B]">
                    دليل رسمي رقم {toArabicDigits(activeSection.index)}
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    {activeSection.title}
                  </h2>
                </div>
                <div className="space-y-1">{renderedBlocks}</div>
              </div>
            ) : (
              <p className="text-center text-sm text-slate-400 py-12">
                اختر لعبة من القائمة لاستعراض قوانينها الرسمية الكاملة.
              </p>
            )}
          </article>
        </div>
      )}
    </div>
  );

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        {panelContent}
      </div>
    );
  }

  return panelContent;
};
