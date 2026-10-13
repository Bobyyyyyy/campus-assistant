"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HourCategoryCount } from "../services/api";
import { colorForCategory, labelForCategory } from "../lib/categories";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/**
 * Bar chart of the events for each hour of the day, with the bars stacked by category.
 * @param props.data event counts for each hour and category
 * @returns the chart
 */
export default function HourlyChart({ data }: { data: HourCategoryCount[] }) {
  const categories = Array.from(new Set(data.map((d) => d.category)));

  const rows = HOURS.map((hour) => {
    const row: Record<string, number | string> = { hour: String(hour).padStart(2, "0") };
    for (const category of categories)
      row[category] = data.find((d) => d.hour === hour && d.category === category)?.count ?? 0;
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip labelFormatter={(hour) => `Ore ${hour}`} />
        <Legend />
        {categories.map((category) => (
          <Bar
            key={category}
            dataKey={category}
            name={labelForCategory(category)}
            stackId="events"
            isAnimationActive={false}
            fill={colorForCategory(category)}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
