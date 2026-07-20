import React from 'react';
import {
    BarChart,
    Bar,
    LineChart,
    Line,
    PieChart,
    Pie,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    Cell
} from 'recharts';
import type { VisualizationConfig } from '../types';

interface DataVisualizationProps {
    config: VisualizationConfig;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC658', '#8DD1E1'];

const DataVisualization: React.FC<DataVisualizationProps> = ({ config }) => {
    const { type, title, data, xKey, yKey, categoryKey, valueKey, colors } = config;

    const chartColors = colors || COLORS;

    if (!data || data.length === 0) {
        return (
            <div className="my-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-gray-500 dark:text-gray-400">No data available for visualization</p>
            </div>
        );
    }

    return (
        <div className="my-4 p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-gray-100">{title}</h3>
            <ResponsiveContainer width="100%" height={350}>
                {type === 'bar' && xKey && yKey && (
                    <BarChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
                        <XAxis 
                            dataKey={xKey} 
                            className="text-xs fill-gray-600 dark:fill-gray-400"
                            angle={data.length > 10 ? -45 : 0}
                            textAnchor={data.length > 10 ? 'end' : 'middle'}
                            height={data.length > 10 ? 80 : 30}
                        />
                        <YAxis className="text-xs fill-gray-600 dark:fill-gray-400" />
                        <Tooltip 
                            contentStyle={{ 
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                border: '1px solid #ccc',
                                borderRadius: '4px'
                            }}
                        />
                        <Legend />
                        <Bar dataKey={yKey} fill={chartColors[0]} radius={[8, 8, 0, 0]} />
                    </BarChart>
                )}

                {type === 'line' && xKey && yKey && (
                    <LineChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
                        <XAxis 
                            dataKey={xKey} 
                            className="text-xs fill-gray-600 dark:fill-gray-400"
                            angle={data.length > 10 ? -45 : 0}
                            textAnchor={data.length > 10 ? 'end' : 'middle'}
                            height={data.length > 10 ? 80 : 30}
                        />
                        <YAxis className="text-xs fill-gray-600 dark:fill-gray-400" />
                        <Tooltip 
                            contentStyle={{ 
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                border: '1px solid #ccc',
                                borderRadius: '4px'
                            }}
                        />
                        <Legend />
                        <Line 
                            type="monotone" 
                            dataKey={yKey} 
                            stroke={chartColors[0]} 
                            strokeWidth={2}
                            dot={{ fill: chartColors[0], r: 4 }}
                        />
                    </LineChart>
                )}

                {type === 'area' && xKey && yKey && (
                    <AreaChart data={data}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
                        <XAxis 
                            dataKey={xKey} 
                            className="text-xs fill-gray-600 dark:fill-gray-400"
                            angle={data.length > 10 ? -45 : 0}
                            textAnchor={data.length > 10 ? 'end' : 'middle'}
                            height={data.length > 10 ? 80 : 30}
                        />
                        <YAxis className="text-xs fill-gray-600 dark:fill-gray-400" />
                        <Tooltip 
                            contentStyle={{ 
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                border: '1px solid #ccc',
                                borderRadius: '4px'
                            }}
                        />
                        <Legend />
                        <Area 
                            type="monotone" 
                            dataKey={yKey} 
                            stroke={chartColors[0]} 
                            fill={chartColors[0]}
                            fillOpacity={0.6}
                        />
                    </AreaChart>
                )}

                {(type === 'pie' || type === 'donut') && categoryKey && valueKey && (
                    <PieChart>
                        <Pie
                            data={data}
                            dataKey={valueKey}
                            nameKey={categoryKey}
                            cx="50%"
                            cy="50%"
                            outerRadius={type === 'donut' ? 100 : 120}
                            innerRadius={type === 'donut' ? 60 : 0}
                            label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}
                            labelLine={true}
                        >
                            {data.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                            ))}
                        </Pie>
                        <Tooltip 
                            contentStyle={{ 
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                border: '1px solid #ccc',
                                borderRadius: '4px'
                            }}
                        />
                        <Legend />
                    </PieChart>
                )}
            </ResponsiveContainer>

            {/* Data summary */}
            <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    Showing {data.length} data point{data.length !== 1 ? 's' : ''}
                </p>
            </div>
        </div>
    );
};

export default DataVisualization;
