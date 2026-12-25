import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { BatchCounts } from '@/domain/types';

export default function DistributionChart({
  counts,
  isLight,
}: {
  counts: BatchCounts;
  isLight: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: 'svg' });

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: isLight ? '#ffffff' : '#0f172a',
        borderColor: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.2)',
        textStyle: { color: isLight ? '#0f172a' : '#f1f5f9', fontFamily: 'Geist, sans-serif' },
      },
      grid: { left: 10, right: 20, top: 10, bottom: 26, containLabel: true },
      xAxis: {
        type: 'category',
        data: ['Valid', 'Invalid', 'Incomplete', 'Unrecognised'],
        axisLabel: { color: isLight ? '#334155' : '#94a3b8', fontSize: 12 },
        axisLine: { lineStyle: { color: isLight ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.18)' } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: isLight ? '#52637d' : '#8ea0ba', fontSize: 11 },
        splitLine: { lineStyle: { color: isLight ? 'rgba(15,23,42,0.06)' : 'rgba(148,163,184,0.08)' } },
      },
      series: [
        {
          type: 'bar',
          barWidth: '46%',
          data: [
            { value: counts.valid, itemStyle: { color: isLight ? '#059669' : '#34d399', borderRadius: [6, 6, 0, 0] } },
            { value: counts.invalid, itemStyle: { color: isLight ? '#e11d48' : '#fb7185', borderRadius: [6, 6, 0, 0] } },
            { value: counts.incomplete, itemStyle: { color: isLight ? '#d97706' : '#fbbf24', borderRadius: [6, 6, 0, 0] } },
            { value: counts.unrecognised, itemStyle: { color: isLight ? '#64748b' : '#94a3b8', borderRadius: [6, 6, 0, 0] } },
          ],
        },
      ],
    };

    chart.setOption(option);
    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [counts, isLight]);

  return (
    <div
      ref={ref}
      className="h-48 w-full"
      role="img"
      aria-label={`Result distribution: ${counts.valid} valid, ${counts.invalid} invalid, ${counts.incomplete} incomplete, ${counts.unrecognised} unrecognised`}
    />
  );
}
