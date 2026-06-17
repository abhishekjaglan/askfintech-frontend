import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export interface ChartConfig {
  type: 'bar' | 'line' | 'area' | 'pie' | 'donut';
  title?: string;
  data: Array<Record<string, any>>;
  xKey: string;
  yKey: string | string[];
  colors?: string[];
  stacked?: boolean;
  height?: number;
}

interface MarkdownChartProps {
  config: ChartConfig;
}

const DEFAULT_COLORS = ['#00c853', '#26a69a', '#4dd0e1', '#7c4dff', '#ff6d00', '#ffd600'];

const MarkdownChart: React.FC<MarkdownChartProps> = ({ config }) => {
  const { type, title, data, xKey, yKey, colors, stacked, height = 280 } = config;
  const palette = colors && colors.length > 0 ? colors : DEFAULT_COLORS;
  const yKeys = Array.isArray(yKey) ? yKey : [yKey];
  const isDarkTheme = typeof document !== 'undefined' && document.body.classList.contains('dark');
  const tickColor = isDarkTheme ? '#cbd5e1' : '#475569';
  const gridStroke = isDarkTheme ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.3)';
  const tooltipContentStyle = {
    background: isDarkTheme ? '#0f172a' : '#ffffff',
    border: isDarkTheme ? '1px solid #334155' : '1px solid #cbd5e1',
    borderRadius: 8,
  };
  const tooltipLabelStyle = { color: isDarkTheme ? '#e5e7eb' : '#111827' };

  const renderChart = () => {
    switch (type) {
      case 'bar':
        return (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} />
            <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
            <Tooltip
              contentStyle={tooltipContentStyle}
              labelStyle={tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {yKeys.map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                fill={palette[i % palette.length]}
                stackId={stacked ? 'stack' : undefined}
              />
            ))}
          </BarChart>
        );

      case 'line':
        return (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} />
            <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
            <Tooltip
              contentStyle={tooltipContentStyle}
              labelStyle={tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {yKeys.map((key, i) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={palette[i % palette.length]}
                dot={{ r: 4, fill: palette[i % palette.length] }}
                strokeWidth={2}
              />
            ))}
          </LineChart>
        );

      case 'area':
        return (
          <AreaChart data={data}>
            <defs>
              {yKeys.map((key, i) => (
                <linearGradient key={key} id={`gradient-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={palette[i % palette.length]} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={palette[i % palette.length]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey={xKey} tick={{ fill: tickColor, fontSize: 11 }} />
            <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
            <Tooltip
              contentStyle={tooltipContentStyle}
              labelStyle={tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {yKeys.map((key, i) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                stroke={palette[i % palette.length]}
                fill={`url(#gradient-${key})`}
                strokeWidth={2}
                stackId={stacked ? 'stack' : undefined}
              />
            ))}
          </AreaChart>
        );

      case 'pie':
      case 'donut':
        return (
          <PieChart>
            <Pie
              data={data}
              dataKey={yKeys[0]}
              nameKey={xKey}
              cx="50%"
              cy="50%"
              outerRadius={type === 'donut' ? 90 : 100}
              innerRadius={type === 'donut' ? 55 : 0}
              label={{ fill: tickColor, fontSize: 11 }}
            >
              {data.map((_, i) => (
                <Cell key={`cell-${i}`} fill={palette[i % palette.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipContentStyle}
              labelStyle={tooltipLabelStyle}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
          </PieChart>
        );

      default:
        return <p style={{ color: '#ef4444' }}>Unsupported chart type: {type}</p>;
    }
  };

  return (
    <div className="markdown-chart">
      {title && <div className="markdown-chart-title">{title}</div>}
      <div className="markdown-chart-body" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default MarkdownChart;
