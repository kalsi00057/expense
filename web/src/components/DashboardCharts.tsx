import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TransactionSummary } from '../types/api';

const FALLBACK_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
];

export function DashboardCharts({ summary }: { summary: TransactionSummary }) {
  const debitCategories = summary.byCategory.filter((c) => c.type === 'DEBIT');
  const flowData = [
    { name: 'Credits', amount: summary.totalCredit, fill: '#10b981' },
    { name: 'Debits', amount: summary.totalDebit, fill: '#f43f5e' },
  ];

  return (
    <div className="charts-grid">
      <section className="card">
        <h3>Cash Flow (Credits vs Debits)</h3>
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={flowData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                {flowData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <h3>Expenses by Category</h3>
        {debitCategories.length === 0 ? (
          <div className="empty-chart muted">
            No debit transactions recorded yet.
          </div>
        ) : (
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={debitCategories}
                  dataKey="total"
                  nameKey="categoryName"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {debitCategories.map((entry, idx) => (
                    <Cell
                      key={entry.categoryId ?? entry.categoryName}
                      fill={
                        entry.color ??
                        FALLBACK_COLORS[idx % FALLBACK_COLORS.length]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
