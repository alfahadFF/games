import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Award, BarChart3, Crown, Gauge, Trophy, Zap } from 'lucide-react';
import { ClubInfo, ClubMember } from '../types/social';
import { getClubMemberClassification } from '../utils/socialStorage';
import { toArabicDigits } from '../utils/storage';

type ChartMetric = 'xp' | 'tournaments' | 'wins';

interface RankedMember extends ClubMember {
  rank: number;
  winRate: number;
  classification: {
    label: string;
    colorClass: string;
    hex: string;
  };
}

interface ClubAnalyticsDashboardProps {
  club: ClubInfo;
}

const DONUT_PALETTE = ['#F5C542', '#34D399', '#38BDF8', '#FB7185', '#A78BFA', '#F97316'];

export const ClubAnalyticsDashboard: React.FC<ClubAnalyticsDashboardProps> = ({ club }) => {
  const [metric, setMetric] = useState<ChartMetric>('xp');
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);
  const barSvgRef = useRef<SVGSVGElement | null>(null);
  const donutSvgRef = useRef<SVGSVGElement | null>(null);
  const finalsScatterSvgRef = useRef<SVGSVGElement | null>(null);

  const rankedMembers = useMemo<RankedMember[]>(() => {
    const sorted = [...club.members].sort(
      (a, b) =>
        b.xpContributed - a.xpContributed ||
        b.tournamentsWon - a.tournamentsWon ||
        b.wins - a.wins
    );
    return sorted.map((m, idx) => ({
      ...m,
      rank: idx + 1,
      winRate: m.matchesPlayed > 0 ? Math.round((m.wins / m.matchesPlayed) * 100) : 0,
      classification: getClubMemberClassification(m, idx),
    }));
  }, [club.members]);

  const totalPoints = useMemo(
    () => rankedMembers.reduce((sum, m) => sum + m.xpContributed, 0),
    [rankedMembers]
  );
  const totalTrophies = useMemo(
    () => rankedMembers.reduce((sum, m) => sum + m.tournamentsWon, 0),
    [rankedMembers]
  );
  const avgWinRate = useMemo(() => {
    if (rankedMembers.length === 0) return 0;
    const sum = rankedMembers.reduce((acc, m) => acc + m.winRate, 0);
    return Math.round(sum / rankedMembers.length);
  }, [rankedMembers]);

  const topMember = rankedMembers[0] ?? null;
  const activeMember =
    rankedMembers.find((m) => m.id === hoveredMemberId) ?? topMember;

  // Render D3 Horizontal Comparison Bar Chart
  useEffect(() => {
    const svgEl = barSvgRef.current;
    if (!svgEl || rankedMembers.length === 0) return;

    const getVal = (m: RankedMember) =>
      metric === 'xp' ? m.xpContributed : metric === 'tournaments' ? m.tournamentsWon : m.wins;

    const data = [...rankedMembers].sort((a, b) => getVal(b) - getVal(a));
    const width = 520;
    const rowHeight = 42;
    const margin = { top: 14, right: 120, bottom: 28, left: 48 };
    const innerH = Math.max(150, data.length * rowHeight);
    const height = innerH + margin.top + margin.bottom;
    const innerW = width - margin.left - margin.right;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const maxVal = Math.max(metric === 'tournaments' ? 3 : 100, d3.max(data, getVal) ?? 1);
    const x = d3.scaleLinear().domain([0, maxVal * 1.15]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(data.map((d) => d.id))
      .range([0, innerH])
      .padding(0.32);

    // Subtle vertical gridlines
    const ticks = x.ticks(4);
    g.selectAll('.grid-line')
      .data(ticks)
      .join('line')
      .attr('class', 'grid-line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', 'rgba(255,255,255,0.07)')
      .attr('stroke-dasharray', '3,3');

    // Bottom X-axis numeric ticks
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(4)
          .tickFormat((d) => toArabicDigits(Number(d)))
      )
      .call((axis) => {
        axis.select('.domain').attr('stroke', 'rgba(255,255,255,0.12)');
        axis.selectAll('line').attr('stroke', 'rgba(255,255,255,0.12)');
        axis
          .selectAll('text')
          .attr('fill', '#94A3B8')
          .attr('font-size', '11px')
          .style('font-family', 'var(--font-mono)');
      });

    // Track background bars
    g.selectAll('.bar-track')
      .data(data)
      .join('rect')
      .attr('x', 0)
      .attr('y', (d) => y(d.id) ?? 0)
      .attr('width', innerW)
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', 'rgba(255,255,255,0.04)');

    // Value bars
    const bars = g
      .selectAll<SVGRectElement, RankedMember>('.bar-fill')
      .data(data, (d) => d.id)
      .join('rect')
      .attr('class', 'bar-fill')
      .attr('x', 0)
      .attr('y', (d) => y(d.id) ?? 0)
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', (d) => d.classification.hex)
      .attr('opacity', 0.88)
      .style('cursor', 'pointer')
      .attr('width', 0);

    bars
      .transition()
      .duration(420)
      .ease(d3.easeCubicOut)
      .attr('width', (d) => Math.max(4, x(getVal(d))));

    bars
      .on('mouseenter', (_ev, d) => setHoveredMemberId(d.id))
      .on('click', (_ev, d) => setHoveredMemberId(d.id));

    // Member names column on the right side
    g.selectAll('.member-label')
      .data(data)
      .join('text')
      .attr('x', innerW + 10)
      .attr('y', (d) => (y(d.id) ?? 0) + y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'start')
      .attr('fill', '#F1F5F9')
      .attr('font-size', '12px')
      .attr('font-weight', '700')
      .text((d) => `${d.name.slice(0, 14)}${d.name.length > 14 ? '…' : ''}`);

    // Value readouts on the left side of the axis
    g.selectAll('.value-label')
      .data(data)
      .join('text')
      .attr('x', -8)
      .attr('y', (d) => (y(d.id) ?? 0) + y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('fill', '#FDE68A')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .style('font-family', 'var(--font-mono)')
      .text((d) => toArabicDigits(getVal(d)));
  }, [metric, rankedMembers]);

  // Render D3 Donut Chart for Member Points Share
  useEffect(() => {
    const svgEl = donutSvgRef.current;
    if (!svgEl || rankedMembers.length === 0) return;

    const size = 220;
    const radius = size / 2;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${size} ${size}`);

    const g = svg.append('g').attr('transform', `translate(${radius},${radius})`);

    const pie = d3
      .pie<RankedMember>()
      .sort(null)
      .value((d) => Math.max(10, d.xpContributed));

    const arc = d3
      .arc<d3.PieArcDatum<RankedMember>>()
      .innerRadius(radius * 0.58)
      .outerRadius(radius * 0.88)
      .padAngle(0.03)
      .cornerRadius(4);

    const arcs = g
      .selectAll('.arc-slice')
      .data(pie(rankedMembers))
      .join('path')
      .attr('class', 'arc-slice')
      .attr('d', arc)
      .attr('fill', (_d, i) => DONUT_PALETTE[i % DONUT_PALETTE.length])
      .attr('opacity', 0.9)
      .style('cursor', 'pointer');

    arcs
      .on('mouseenter', (_ev, d) => setHoveredMemberId(d.data.id))
      .on('click', (_ev, d) => setHoveredMemberId(d.data.id));

    // Center Metric Text
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', -4)
      .attr('fill', '#F5C542')
      .attr('font-size', '20px')
      .attr('font-weight', '800')
      .style('font-family', 'var(--font-mono)')
      .text(toArabicDigits(totalPoints));

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', 16)
      .attr('fill', '#94A3B8')
      .attr('font-size', '11px')
      .text('نقطة إجمالية');
  }, [rankedMembers, totalPoints]);

  // Render D3 Finals Reaction Speed vs. Decision Accuracy Scatter/Bubble Chart
  useEffect(() => {
    const svgEl = finalsScatterSvgRef.current;
    if (!svgEl || rankedMembers.length === 0) return;

    const width = 680;
    const height = 270;
    const margin = { top: 22, right: 32, bottom: 44, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const reactionValues = rankedMembers.map((m) => m.finalsReactionMs / 1000);
    const minSec = Math.max(0.6, Math.floor((d3.min(reactionValues) ?? 1.2) * 10) / 10 - 0.3);
    const maxSec = Math.max(3.6, Math.ceil((d3.max(reactionValues) ?? 3.0) * 10) / 10 + 0.3);

    // X-Axis: Reaction time in seconds (left = fastest, right = slower)
    const x = d3.scaleLinear().domain([minSec, maxSec]).range([0, innerW]);
    // Y-Axis: Finals decision accuracy percentage (55% - 100%)
    const y = d3.scaleLinear().domain([55, 100]).range([innerH, 0]);
    const rScale = d3
      .scaleSqrt()
      .domain([1, Math.max(8, d3.max(rankedMembers, (m) => m.finalsPlayed) ?? 8)])
      .range([8, 17]);

    // Elite zone highlight (Fast <= 2.1s AND Accurate >= 82%)
    const eliteX = Math.max(0, Math.min(innerW, x(2.1)));
    const eliteY = Math.max(0, Math.min(innerH, y(82)));
    g.append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', eliteX)
      .attr('height', eliteY)
      .attr('rx', 8)
      .attr('fill', 'rgba(16, 185, 129, 0.09)')
      .attr('stroke', 'rgba(52, 211, 153, 0.28)')
      .attr('stroke-dasharray', '4,4');

    g.append('text')
      .attr('x', 10)
      .attr('y', 16)
      .attr('fill', '#6EE7B7')
      .attr('font-size', '10.5px')
      .attr('font-weight', '700')
      .text('نطاق النخبة (تفاعل سريع + دقة عالية)');

    // Gridlines
    g.selectAll('.h-grid')
      .data([60, 70, 80, 90, 100])
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', 'rgba(255,255,255,0.06)');

    g.selectAll('.v-grid')
      .data(x.ticks(5))
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', 'rgba(255,255,255,0.06)');

    // X-Axis
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(5)
          .tickFormat((d) => `${toArabicDigits(Number(d).toFixed(1))}ث`)
      )
      .call((axis) => {
        axis.select('.domain').attr('stroke', 'rgba(255,255,255,0.16)');
        axis.selectAll('line').attr('stroke', 'rgba(255,255,255,0.16)');
        axis.selectAll('text').attr('fill', '#94A3B8').attr('font-size', '10.5px');
      });

    // Y-Axis
    g.append('g')
      .call(
        d3
          .axisLeft(y)
          .tickValues([60, 70, 80, 90, 100])
          .tickFormat((d) => `${toArabicDigits(Number(d))}٪`)
      )
      .call((axis) => {
        axis.select('.domain').attr('stroke', 'rgba(255,255,255,0.16)');
        axis.selectAll('line').attr('stroke', 'rgba(255,255,255,0.16)');
        axis.selectAll('text').attr('fill', '#94A3B8').attr('font-size', '10.5px');
      });

    // Axis Titles
    g.append('text')
      .attr('x', innerW / 2)
      .attr('y', innerH + 34)
      .attr('text-anchor', 'middle')
      .attr('fill', '#CBD5E1')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .text('متوسط سرعة التفاعل في النهائيات (الأقل أسرع ←)');

    // Member Bubbles
    const nodes = g
      .selectAll<SVGGElement, RankedMember>('.scatter-node')
      .data(rankedMembers, (d) => d.id)
      .join('g')
      .attr('class', 'scatter-node')
      .style('cursor', 'pointer')
      .attr('transform', (d) => `translate(${x(d.finalsReactionMs / 1000)},${y(d.finalsAccuracyPct)})`);

    nodes
      .append('circle')
      .attr('r', 0)
      .attr('fill', (d) => d.classification.hex)
      .attr('fill-opacity', (d) => (hoveredMemberId && hoveredMemberId !== d.id ? 0.45 : 0.85))
      .attr('stroke', (d) => (hoveredMemberId === d.id ? '#FFFFFF' : '#0B1117'))
      .attr('stroke-width', (d) => (hoveredMemberId === d.id ? 2.5 : 1.5))
      .transition()
      .duration(400)
      .attr('r', (d) => rScale(Math.max(1, d.finalsPlayed)));

    nodes
      .append('text')
      .attr('x', 0)
      .attr('y', (d) => -rScale(Math.max(1, d.finalsPlayed)) - 6)
      .attr('text-anchor', 'middle')
      .attr('fill', '#F8FAFC')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .text((d) => d.name.split(' ')[0]);

    nodes
      .on('mouseenter', (_ev, d) => setHoveredMemberId(d.id))
      .on('click', (_ev, d) => setHoveredMemberId(d.id));
  }, [hoveredMemberId, rankedMembers]);

  if (rankedMembers.length === 0) {
    return (
      <div className="bg-[#0B1117] border border-white/10 rounded-xl p-6 text-center text-xs text-slate-400">
        لا توجد إحصائيات أعضاء لعرضها بعد — ادعُ أصدقاءك إلى النادي لتظهر المقارنات هنا.
      </div>
    );
  }

  return (
    <div className="bg-[#0B1117] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Dashboard Header + Metric Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
        <div className="flex items-center gap-2.5">
          {club.emblemImageUrl ? (
            <img
              src={club.emblemImageUrl}
              alt={club.name}
              className="w-10 h-10 rounded-lg object-cover border border-[#D99B26]/55 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#D99B26]/15 border border-[#D99B26]/40 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-[#F5C542]" />
            </div>
          )}
          <div>
            <h5 className="font-display text-sm sm:text-base font-extrabold text-white">
              لوحة إحصائيات ومقارنة أعضاء {club.name}
            </h5>
            <p className="text-[11px] text-slate-400">
              تحليل النقاط، البطولات، سرعة التفاعل، ودقة القرارات في المباريات النهائية
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#131B24] border border-white/10 rounded-lg">
          {[
            { id: 'xp' as const, label: 'مجموع النقاط' },
            { id: 'tournaments' as const, label: 'البطولات' },
            { id: 'wins' as const, label: 'الانتصارات' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMetric(opt.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metric === opt.id
                  ? 'bg-[#D99B26] text-[#0B1117]'
                  : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Compact Club KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-[#131B24] border border-white/8 rounded-xl p-3">
          <p className="text-[11px] text-slate-400">مجموع نقاط الأعضاء</p>
          <p className="font-mono text-lg font-extrabold text-[#F5C542] mt-0.5">
            {toArabicDigits(totalPoints)}
          </p>
        </div>
        <div className="bg-[#131B24] border border-white/8 rounded-xl p-3">
          <p className="text-[11px] text-slate-400">البطولات المحققة</p>
          <p className="font-mono text-lg font-extrabold text-emerald-400 mt-0.5">
            {toArabicDigits(totalTrophies)} بطولة
          </p>
        </div>
        <div className="bg-[#131B24] border border-white/8 rounded-xl p-3">
          <p className="text-[11px] text-slate-400">متصدر النادي</p>
          <p className="font-display text-sm sm:text-base font-extrabold text-white truncate mt-0.5">
            {topMember?.name ?? '-'}
          </p>
        </div>
        <div className="bg-[#131B24] border border-white/8 rounded-xl p-3">
          <p className="text-[11px] text-slate-400">متوسط نسبة الفوز</p>
          <p className="font-mono text-lg font-extrabold text-sky-300 mt-0.5">
            {toArabicDigits(avgWinRate)}٪
          </p>
        </div>
      </div>

      {/* Interactive D3 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* D3 Bar Comparison */}
        <div className="lg:col-span-7 bg-[#131B24] border border-white/8 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">
              {metric === 'xp'
                ? 'مقارنة النقاط المكتسبة بين الأعضاء'
                : metric === 'tournaments'
                  ? 'عدد البطولات التي فاز بها كل عضو'
                  : 'مقارنة الانتصارات الفردية'}
            </span>
            {activeMember && (
              <span className="text-[11px] text-[#E9AE3B] tabular-nums">
                المحدد: {activeMember.name} ({activeMember.classification.label})
              </span>
            )}
          </div>

          <div className="w-full overflow-x-auto">
            <svg ref={barSvgRef} className="w-full min-w-[340px] h-auto" role="img" aria-label="رسم بياني مقارن لأعضاء النادي" />
          </div>
        </div>

        {/* D3 Donut Distribution */}
        <div className="lg:col-span-5 bg-[#131B24] border border-white/8 rounded-xl p-4 flex flex-col justify-between gap-3">
          <span className="text-xs font-bold text-white">توزيع مساهمة النقاط في النادي</span>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            <svg ref={donutSvgRef} className="w-40 h-40 shrink-0" role="img" aria-label="توزيع مساهمة أعضاء النادي" />
            <div className="flex-1 w-full space-y-1.5 text-xs tabular-nums">
              {rankedMembers.map((m, i) => {
                const pct = totalPoints > 0 ? Math.round((m.xpContributed / totalPoints) * 100) : 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onMouseEnter={() => setHoveredMemberId(m.id)}
                    onClick={() => setHoveredMemberId(m.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-right transition-colors ${
                      activeMember?.id === m.id ? 'bg-white/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: DONUT_PALETTE[i % DONUT_PALETTE.length] }}
                      />
                      <span className="text-slate-200 truncate">{m.name}</span>
                    </span>
                    <span className="font-mono font-bold text-slate-300 shrink-0">
                      {toArabicDigits(pct)}٪
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* D3 Finals Reaction Speed vs. Decision Accuracy Visualization */}
      <div className="bg-[#131B24] border border-white/8 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <h6 className="text-xs sm:text-sm font-extrabold text-white">
                مقارنة سرعة التفاعل ودقة القرارات في المباريات النهائية (D3)
              </h6>
              <p className="text-[11px] text-slate-400">
                كل دائرة تمثل عضواً (حجمها يعكس عدد النهائيات التي خاضها)
              </p>
            </div>
          </div>

          {activeMember && (
            <div className="flex flex-wrap items-center gap-3 bg-[#0B1117] border border-white/10 rounded-lg px-3 py-1.5 text-[11px] tabular-nums">
              <span className="font-bold text-white">{activeMember.name}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-mono">
                <Zap className="w-3 h-3" />
                {(activeMember.finalsReactionMs / 1000).toFixed(2)}ث
              </span>
              <span className="inline-flex items-center gap-1 text-[#F5C542] font-mono">
                <Gauge className="w-3 h-3" />
                دقة {toArabicDigits(activeMember.finalsAccuracyPct)}٪
              </span>
              <span className="text-slate-400">
                ({toArabicDigits(activeMember.finalsPlayed)} نهائيات)
              </span>
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            ref={finalsScatterSvgRef}
            className="w-full min-w-[440px] h-auto"
            role="img"
            aria-label="رسم D3 لسرعة التفاعل ودقة القرارات في النهائيات"
          />
        </div>
      </div>

      {/* High-Density Member Ranking Table */}
      <div className="overflow-x-auto border border-white/8 rounded-xl bg-[#131B24]">
        <table className="w-full text-right text-xs tabular-nums">
          <thead className="border-b border-white/10 text-slate-400 bg-[#0F161E]">
            <tr>
              <th className="py-2.5 px-3 font-bold">الترتيب</th>
              <th className="py-2.5 px-3 font-bold">العضو</th>
              <th className="py-2.5 px-3 font-bold">التصنيف داخل النادي</th>
              <th className="py-2.5 px-3 font-bold">مجموع النقاط</th>
              <th className="py-2.5 px-3 font-bold">البطولات</th>
              <th className="py-2.5 px-3 font-bold">سرعة التفاعل</th>
              <th className="py-2.5 px-3 font-bold">دقة النهائيات</th>
              <th className="py-2.5 px-3 font-bold">الانتصارات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {rankedMembers.map((m) => (
              <tr
                key={m.id}
                onMouseEnter={() => setHoveredMemberId(m.id)}
                className={`transition-colors ${
                  activeMember?.id === m.id ? 'bg-white/[0.04]' : 'hover:bg-white/[0.025]'
                }`}
              >
                <td className="py-2.5 px-3 font-mono font-bold text-[#E9AE3B]">
                  #{toArabicDigits(m.rank)}
                </td>
                <td className="py-2.5 px-3 font-bold text-white">
                  <span className="inline-flex items-center gap-1.5">
                    {m.role === 'leader' && <Crown className="w-3.5 h-3.5 text-[#F5C542]" />}
                    <span>{m.name}</span>
                  </span>
                </td>
                <td className={`py-2.5 px-3 font-bold ${m.classification.colorClass}`}>
                  <span className="inline-flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>{m.classification.label}</span>
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-white">
                  {toArabicDigits(m.xpContributed)} XP
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3" />
                    <span>{toArabicDigits(m.tournamentsWon)}</span>
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono text-sky-300">
                  {(m.finalsReactionMs / 1000).toFixed(2)}ث
                </td>
                <td className="py-2.5 px-3 font-mono font-bold text-emerald-300">
                  {toArabicDigits(m.finalsAccuracyPct)}٪
                </td>
                <td className="py-2.5 px-3 font-mono text-slate-300">
                  {toArabicDigits(m.wins)} / {toArabicDigits(m.matchesPlayed)} ({toArabicDigits(m.winRate)}٪)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
