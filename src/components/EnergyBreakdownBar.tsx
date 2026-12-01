import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import type { NutritionRow } from '../data/flavours';

type MacroKey = 'fat' | 'carbs' | 'protein';

interface MacroSegment {
  key: MacroKey;
  label: string;
  shortLabel: string;
  grams: number;
  kcal: number;
  pct: number;
  color: string;
  x0: number;
  x1: number;
}

interface EnergyBreakdownBarProps {
  flavourId: string;
  nutrition: NutritionRow[];
  expanded: boolean;
  prefersReducedMotion: boolean;
}

const BAR_WIDTH = 220;
const BAR_HEIGHT = 14;
const SEGMENT_GAP = 2;

function parseGrams(rows: NutritionRow[], labelMatch: string): number {
  const row = rows.find((r) => r.label.toLowerCase().includes(labelMatch));
  if (!row) return 0;
  const match = row.value.match(/[\d.]+/);
  return match ? parseFloat(match[0]) : 0;
}

export const EnergyBreakdownBar: React.FC<EnergyBreakdownBarProps> = ({
  flavourId,
  nutrition,
  expanded,
  prefersReducedMotion,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeKey, setActiveKey] = useState<MacroKey | null>(null);

  const { segments, totalKcal } = useMemo(() => {
    const fatG = parseGrams(nutrition, 'fat');
    const carbsG = parseGrams(nutrition, 'carbohydrate');
    const proteinG = parseGrams(nutrition, 'protein');

    const fatKcal = fatG * 9;
    const carbsKcal = carbsG * 4;
    const proteinKcal = proteinG * 4;
    const sumKcal = Math.max(1, fatKcal + carbsKcal + proteinKcal);

    const rawFatPct = Math.round((fatKcal / sumKcal) * 100);
    const rawProteinPct = Math.max(1, Math.round((proteinKcal / sumKcal) * 100));
    const rawCarbsPct = Math.max(0, 100 - rawFatPct - rawProteinPct);

    const items: Omit<MacroSegment, 'x0' | 'x1'>[] = [
      {
        key: 'fat',
        label: 'Fat',
        shortLabel: 'Fat',
        grams: fatG,
        kcal: fatKcal,
        pct: rawFatPct,
        color: '#4A2B18', // Swiss Cocoa Espresso
      },
      {
        key: 'carbs',
        label: 'Carbs',
        shortLabel: 'Carbs',
        grams: carbsG,
        kcal: carbsKcal,
        pct: rawCarbsPct,
        color: '#D49B27', // Alpine Honey Gold
      },
      {
        key: 'protein',
        label: 'Protein',
        shortLabel: 'Prot',
        grams: proteinG,
        kcal: proteinKcal,
        pct: rawProteinPct,
        color: '#B82026', // Toblerone Crimson
      },
    ];

    let cursor = 0;
    const stacked: MacroSegment[] = items.map((item) => {
      const seg: MacroSegment = {
        ...item,
        x0: cursor,
        x1: cursor + item.kcal,
      };
      cursor += item.kcal;
      return seg;
    });

    return { segments: stacked, totalKcal: sumKcal };
  }, [nutrition]);

  const clipId = `energy-clip-${flavourId}`;

  // D3 render & expand animation
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.attr('viewBox', `0 0 ${BAR_WIDTH} ${BAR_HEIGHT}`);

    // Ensure rounded outer pill clipPath + track exist
    let defs = svg.select<SVGDefsElement>('defs');
    if (defs.empty()) {
      defs = svg.append('defs');
      defs
        .append('clipPath')
        .attr('id', clipId)
        .append('rect')
        .attr('x', 0)
        .attr('y', 1)
        .attr('width', BAR_WIDTH)
        .attr('height', BAR_HEIGHT - 2)
        .attr('rx', 6)
        .attr('ry', 6);
    }

    let track = svg.select<SVGRectElement>('rect.energy-track');
    if (track.empty()) {
      track = svg
        .append('rect')
        .attr('class', 'energy-track')
        .attr('x', 0)
        .attr('y', 1)
        .attr('width', BAR_WIDTH)
        .attr('height', BAR_HEIGHT - 2)
        .attr('rx', 6)
        .attr('ry', 6)
        .attr('fill', 'rgba(28, 23, 20, 0.08)');
    }

    let group = svg.select<SVGGElement>('g.energy-bars');
    if (group.empty()) {
      group = svg
        .append('g')
        .attr('class', 'energy-bars')
        .attr('clip-path', `url(#${clipId})`);
    }

    const totalGaps = SEGMENT_GAP * (segments.length - 1);
    const scale = d3
      .scaleLinear()
      .domain([0, totalKcal])
      .range([0, BAR_WIDTH - totalGaps]);

    const rects = group
      .selectAll<SVGRectElement, MacroSegment>('rect.energy-seg')
      .data(segments, (d) => d.key)
      .join((enter) =>
        enter
          .append('rect')
          .attr('class', 'energy-seg')
          .attr('y', 1)
          .attr('height', BAR_HEIGHT - 2)
          .attr('rx', 2)
          .attr('ry', 2)
          .attr('x', 0)
          .attr('width', 0)
          .attr('fill', (d) => d.color)
          .style('cursor', 'pointer'),
      )
      .attr('fill', (d) => d.color)
      .on('mouseenter', (_event, d) => setActiveKey(d.key))
      .on('mouseleave', () => setActiveKey(null));

    rects.interrupt();

    if (!expanded) {
      rects.attr('x', 0).attr('width', 0);
      return;
    }

    if (prefersReducedMotion) {
      rects
        .attr('x', (d, i) => scale(d.x0) + i * SEGMENT_GAP)
        .attr('width', (d) => Math.max(4, scale(d.kcal)));
      return;
    }

    rects
      .attr('x', 0)
      .attr('width', 0)
      .transition()
      .duration(620)
      .delay((_d, i) => 70 + i * 55)
      .ease(d3.easeCubicOut)
      .attr('x', (d, i) => scale(d.x0) + i * SEGMENT_GAP)
      .attr('width', (d) => Math.max(4, scale(d.kcal)));
  }, [clipId, expanded, prefersReducedMotion, segments, totalKcal]);

  // D3 interactive hover emphasis
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const segs = d3.select(svgEl).selectAll<SVGRectElement, MacroSegment>('rect.energy-seg');
    segs
      .transition()
      .duration(prefersReducedMotion ? 0 : 160)
      .attr('opacity', (d) => (activeKey === null || activeKey === d.key ? 1 : 0.34));
  }, [activeKey, prefersReducedMotion]);

  const activeSeg = segments.find((s) => s.key === activeKey) ?? null;

  return (
    <div className="energy-breakdown">
      <div className="energy-head">
        <span className="card-details-label">Energy Breakdown</span>
        <span className="energy-readout">
          {activeSeg
            ? `${activeSeg.label} ${activeSeg.grams}g (${activeSeg.pct}%)`
            : '% kcal split'}
        </span>
      </div>

      <svg
        ref={svgRef}
        className="energy-svg"
        role="img"
        aria-label={`Energy breakdown: ${segments
          .map((s) => `${s.label} ${s.pct}% (${s.grams}g)`)
          .join(', ')}`}
      />

      <div className="energy-legend">
        {segments.map((seg) => {
          const isActive = activeKey === seg.key;
          const isDimmed = activeKey !== null && !isActive;
          return (
            <button
              key={seg.key}
              type="button"
              className={`energy-legend-item ${isActive ? 'active' : ''} ${isDimmed ? 'dimmed' : ''}`}
              onMouseEnter={() => setActiveKey(seg.key)}
              onMouseLeave={() => setActiveKey(null)}
              onFocus={() => setActiveKey(seg.key)}
              onBlur={() => setActiveKey(null)}
            >
              <span
                className="energy-dot"
                style={{ backgroundColor: seg.color }}
                aria-hidden="true"
              />
              <span className="energy-legend-text">
                <span className="energy-legend-name">{seg.shortLabel}</span>
                <span className="energy-legend-val">{seg.pct}%</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
