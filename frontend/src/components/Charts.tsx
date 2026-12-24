import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck2 } from 'lucide-react';
import type { ECharts } from 'echarts';

import { CheckInStats, InvitationStats, RechargeRewardStats, Sub2APIGroupRateSeries } from '../api';

const rateChartColors = ['#2563eb', '#16a34a', '#dc2626', '#d18a2c', '#7c3aed', '#0891b2', '#4f46e5'];

function useChartTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setIsDark(root.dataset.theme === 'dark'));
    setIsDark(root.dataset.theme === 'dark');
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return useMemo(() => ({
    text: isDark ? '#e5f0f2' : '#172b35',
    muted: isDark ? '#afc3ca' : '#526771',
    line: isDark ? 'rgba(197, 224, 232, 0.18)' : 'rgba(66, 93, 109, 0.2)',
    tooltip: isDark ? '#1b2c34' : '#ffffff'
  }), [isDark]);
}

function chartAxisStyles(theme: ReturnType<typeof useChartTheme>) {
  return {
    axisLabel: { color: theme.muted },
    axisLine: { lineStyle: { color: theme.line } },
    axisTick: { lineStyle: { color: theme.line } },
    splitLine: { lineStyle: { color: theme.line } }
  };
}

function chartTooltipStyle(theme: ReturnType<typeof useChartTheme>) {
  return {
    backgroundColor: theme.tooltip,
    borderColor: theme.line,
    textStyle: { color: theme.text }
  };
}

function escapeTooltipHTML(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character] ?? character));
}

function formatRateChartTime(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function toRateChartTimestamp(value: unknown) {
  if (typeof value === 'number') {
    return value;
  }
  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    return numeric;
  }
  return typeof value === 'string' ? new Date(value).getTime() : Number.NaN;
}

function effectiveRateAt(points: { timestamp: number; rate: number }[], timestamp: number) {
  let low = 0;
  let high = points.length - 1;
  let match = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (points[middle].timestamp <= timestamp) {
      match = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return match >= 0 ? points[match].rate : undefined;
}

export function RateLineChart({ series }: { series: Sub2APIGroupRateSeries[] }) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const theme = useChartTheme();

  useEffect(() => {
    if (!chartRef.current || series.length === 0) {
      return;
    }
    let disposed = false;
    let chart: ECharts | null = null;
    const resize = () => chart?.resize();
    const tooltipSeries = series.map((item, index) => ({
      name: `${item.groupName}${item.publicVisible ? ' · 公开' : ''}`,
      color: rateChartColors[index % rateChartColors.length],
      points: item.points
        .map((point) => ({ timestamp: new Date(point.time).getTime(), rate: point.rate }))
        .filter((point) => Number.isFinite(point.timestamp))
        .sort((left, right) => left.timestamp - right.timestamp)
    }));
    import('echarts').then((echarts) => {
      if (disposed || !chartRef.current) {
        return;
      }
      chart = echarts.init(chartRef.current);
      chart.setOption({
        textStyle: { color: theme.text },
        color: rateChartColors,
        tooltip: {
          trigger: 'axis',
          ...chartTooltipStyle(theme),
          confine: true,
          extraCssText: 'max-height: 60vh; overflow-y: auto;',
          axisPointer: { type: 'line' },
          formatter: (rawParams: unknown) => {
            const params = Array.isArray(rawParams) ? rawParams : [rawParams];
            const first = params[0] as { axisValue?: unknown; value?: unknown } | undefined;
            const pointValue = Array.isArray(first?.value) ? first.value[0] : undefined;
            const timestamp = toRateChartTimestamp(first?.axisValue ?? pointValue);
            if (!Number.isFinite(timestamp)) {
              return '';
            }
            const rows = tooltipSeries.map((item) => {
              const activeRate = effectiveRateAt(item.points, timestamp);
              const value = activeRate === undefined ? '暂无' : `${activeRate}x`;
              return `<div style="display:flex;align-items:center;gap:7px;min-width:210px;line-height:22px;">`
                + `<span style="width:9px;height:9px;border-radius:50%;background:${item.color};flex:0 0 auto;"></span>`
                + `<span style="flex:1;overflow-wrap:anywhere;">${escapeTooltipHTML(item.name)}</span>`
                + `<strong style="margin-left:12px;white-space:nowrap;">${value}</strong>`
                + '</div>';
            });
            return `<div style="font-weight:600;margin-bottom:5px;">${formatRateChartTime(timestamp)}</div>${rows.join('')}`;
          }
        },
        legend: { top: 0, type: 'scroll', textStyle: { color: theme.muted } },
        grid: { left: 44, right: 18, top: 48, bottom: 36 },
        xAxis: { type: 'time', ...chartAxisStyles(theme) },
        yAxis: {
          type: 'value',
          min: 'dataMin',
          ...chartAxisStyles(theme),
          axisLabel: { formatter: '{value}x', color: theme.muted }
        },
        series: series.map((item) => ({
          name: `${item.groupName}${item.publicVisible ? ' · 公开' : ''}`,
          type: 'line',
          step: 'end',
          showSymbol: item.points.length < 18,
          data: item.points.map((point) => [point.time, point.rate])
        }))
      });
      window.addEventListener('resize', resize);
    });
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      chart?.dispose();
    };
  }, [series, theme]);

  if (series.length === 0) {
    return <div className="amount-stats-empty">暂无倍率变化数据</div>;
  }

  return <div className="rate-chart" ref={chartRef} />;
}

export function CheckInTrendChart({
  title,
  daily,
  valueKey,
  unit,
  color
}: {
  title: string;
  daily: CheckInStats['daily'];
  valueKey: 'amount' | 'users';
  unit: string;
  color: string;
}) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const theme = useChartTheme();

  useEffect(() => {
    if (!chartRef.current || daily.length === 0) {
      return;
    }
    let disposed = false;
    let chart: ECharts | null = null;
    const resize = () => chart?.resize();
    import('echarts').then((echarts) => {
      if (disposed || !chartRef.current) {
        return;
      }
      chart = echarts.init(chartRef.current);
      chart.setOption({
        textStyle: { color: theme.text },
        color: [color],
        tooltip: { trigger: 'axis', ...chartTooltipStyle(theme) },
        grid: { left: 48, right: 18, top: 34, bottom: 34 },
        xAxis: {
          type: 'category',
          data: daily.map((item) => item.signDate.slice(5)),
          boundaryGap: false,
          ...chartAxisStyles(theme)
        },
        yAxis: {
          type: 'value',
          minInterval: valueKey === 'users' ? 1 : 0,
          ...chartAxisStyles(theme),
          axisLabel: { formatter: `{value}${unit}`, color: theme.muted }
        },
        series: [{
          name: title,
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.08 },
          showSymbol: daily.length < 18,
          data: daily.map((item) => Number(item[valueKey] ?? 0))
        }]
      });
      window.addEventListener('resize', resize);
    });
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      chart?.dispose();
    };
  }, [color, daily, theme, title, unit, valueKey]);

  if (daily.length === 0) {
    return <div className="amount-stats-empty">暂无签到统计数据</div>;
  }

  return (
    <div className="checkin-chart-card">
      <div className="settings-title">
        <CalendarCheck2 size={17} />
        <span>{title}</span>
      </div>
      <div className="checkin-chart" ref={chartRef} />
    </div>
  );
}

export function RechargeRewardTrendChart({ daily }: { daily: RechargeRewardStats['daily'] }) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const theme = useChartTheme();

  useEffect(() => {
    if (!chartRef.current || daily.length === 0) {
      return;
    }
    let disposed = false;
    let chart: ECharts | null = null;
    const resize = () => chart?.resize();
    import('echarts').then((echarts) => {
      if (disposed || !chartRef.current) {
        return;
      }
      chart = echarts.init(chartRef.current);
      chart.setOption({
        textStyle: { color: theme.text },
        color: ['#d97706'],
        tooltip: {
          trigger: 'axis',
          ...chartTooltipStyle(theme),
          valueFormatter: (value: number | string) => `${Number(value).toFixed(2)}`
        },
        grid: { left: 48, right: 18, top: 34, bottom: 34 },
        xAxis: {
          type: 'category',
          data: daily.map((item) => item.rewardDate.slice(5)),
          boundaryGap: false,
          ...chartAxisStyles(theme)
        },
        yAxis: {
          type: 'value',
          min: 0,
          ...chartAxisStyles(theme),
          axisLabel: { formatter: '{value}', color: theme.muted }
        },
        series: [{
          name: '返利金额',
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.08 },
          showSymbol: daily.length < 18,
          data: daily.map((item) => Number(item.amount ?? 0))
        }]
      });
      window.addEventListener('resize', resize);
    });
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      chart?.dispose();
    };
  }, [daily, theme]);

  return (
    <div className="recharge-reward-chart-card">
      <div className="settings-title">
        <CalendarCheck2 size={17} />
        <span>近 30 日返利金额</span>
      </div>
      <div className="checkin-chart" ref={chartRef} />
    </div>
  );
}

export function InvitationTrendChart({ daily }: { daily: InvitationStats['daily'] }) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const theme = useChartTheme();

  useEffect(() => {
    if (!chartRef.current || daily.length === 0) {
      return;
    }
    let disposed = false;
    let chart: ECharts | null = null;
    const resize = () => chart?.resize();
    import('echarts').then((echarts) => {
      if (disposed || !chartRef.current) {
        return;
      }
      chart = echarts.init(chartRef.current);
      chart.setOption({
        textStyle: { color: theme.text },
        color: ['#2563eb', '#d97706'],
        tooltip: { trigger: 'axis', ...chartTooltipStyle(theme) },
        legend: { top: 0, textStyle: { color: theme.muted } },
        grid: { left: 48, right: 48, top: 42, bottom: 34 },
        xAxis: {
          type: 'category',
          data: daily.map((item) => item.rewardDate.slice(5)),
          boundaryGap: false,
          ...chartAxisStyles(theme)
        },
        yAxis: [
          {
            type: 'value',
            minInterval: 1,
            ...chartAxisStyles(theme),
            axisLabel: { formatter: '{value} 人', color: theme.muted }
          },
          {
            type: 'value',
            min: 0,
            ...chartAxisStyles(theme),
            axisLabel: { formatter: '{value}', color: theme.muted }
          }
        ],
        series: [
          {
            name: '成功邀请人数',
            type: 'line',
            smooth: true,
            areaStyle: { opacity: 0.06 },
            showSymbol: daily.length < 18,
            data: daily.map((item) => Number(item.users ?? 0))
          },
          {
            name: '发放金额',
            type: 'line',
            yAxisIndex: 1,
            smooth: true,
            showSymbol: daily.length < 18,
            data: daily.map((item) => Number(item.amount ?? 0))
          }
        ]
      });
      window.addEventListener('resize', resize);
    });
    return () => {
      disposed = true;
      window.removeEventListener('resize', resize);
      chart?.dispose();
    };
  }, [daily, theme]);

  return (
    <section className="invitation-trend-chart-card">
      <div className="settings-title">
        <CalendarCheck2 size={17} />
        <span>近 30 日邀请奖励</span>
      </div>
      <div className="checkin-chart" ref={chartRef} />
    </section>
  );
}
