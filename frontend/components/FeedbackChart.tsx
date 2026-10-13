"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Feedback, FeedbackCount } from "../services/api";
import { colorForCategory, labelForCategory } from "../lib/categories";
import { feedbackLabel } from "../lib/eventLabels";

const FEEDBACKS: Feedback[] = ["useful", "not_useful", "saved", "ignored"];

/**
 * Bar chart of the feedback given by the users (useful, not useful, saved, ignored), stacked by category.
 * @param props.data feedback counts for each feedback value and category
 * @returns the chart
 */
export default function FeedbackChart({ data }: { data: FeedbackCount[] }) {
  const categories = Array.from(new Set(data.map((d) => d.category)));

  const rows = FEEDBACKS.map((feedback) => {
    const row: Record<string, number | string> = { feedback: feedbackLabel(feedback) };
    for (const category of categories)
      row[category] = data.find((d) => d.feedback === feedback && d.category === category)?.count ?? 0;
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="feedback" tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend />
        {categories.map((category) => (
          <Bar
            key={category}
            dataKey={category}
            name={labelForCategory(category)}
            stackId="feedback"
            isAnimationActive={false}
            fill={colorForCategory(category)}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
