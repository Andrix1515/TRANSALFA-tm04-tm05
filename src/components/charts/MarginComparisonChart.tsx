import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OPTIMIZATION_RESULTS } from '../../data/optimizationResults';
import type { SolvedModeResult } from '../../types';
import { formatCurrencyPEN } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

const BAR_COLORS: Record<string, string> = {
  lp_continuo: '#315C85',
  milp_global: '#168568',
  milp_simplificado: '#D99035',
};

interface MarginComparisonChartProps {
  modes?: SolvedModeResult[];
  badgeLabel?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      name: string;
      dailyContributionMargin: number;
      natureTag: string;
    };
  }>;
}

function MarginTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-[#1D2939]">{item.name}</p>
      <p className="mt-0.5 text-[#667085]">{item.natureTag}</p>
      <p className="mt-1.5 font-mono text-sm font-bold text-[#172B46] tabular-nums">
        {formatCurrencyPEN(item.dailyContributionMargin)} / día
      </p>
    </div>
  );
}

export function MarginComparisonChart({
  modes,
  badgeLabel = 'Valores auditados',
}: MarginComparisonChartProps) {
  const source = modes
    ? modes
        .filter((m) => m.feasible && m.dailyContributionMargin !== null)
        .map((m) => ({
          id: m.id,
          shortName: m.shortName,
          name: m.name,
          dailyContributionMargin: m.dailyContributionMargin as number,
          natureTag: m.natureTag,
        }))
    : OPTIMIZATION_RESULTS.map((r) => ({
        id: r.id,
        shortName: r.shortName,
        name: r.name,
        dailyContributionMargin: r.dailyContributionMargin,
        natureTag: r.natureTag,
      }));

  const minVal = source.length ? Math.min(...source.map((d) => d.dailyContributionMargin)) : 38800;
  const maxVal = source.length ? Math.max(...source.map((d) => d.dailyContributionMargin)) : 39030;
  const domainMin = Math.max(0, Math.floor((minVal - 80) / 100) * 100);
  const domainMax = Math.ceil((maxVal + 40) / 50) * 50;

  return (
    <Card>
      <CardHeader
        title="Comparación de los tres resultados de optimización"
        subtitle={`Margen de contribución diario (escala desde ${formatCurrencyPEN(domainMin, 0)})`}
        action={<Badge variant="info">{badgeLabel}</Badge>}
      />
      <CardBody>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={source}
              margin={{ top: 12, right: 16, left: 12, bottom: 8 }}
              barSize={52}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="shortName"
                tick={{ fill: '#475467', fontSize: 12 }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                domain={[domainMin, domainMax]}
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `S/ ${v.toLocaleString('es-PE')}`}
                width={82}
              />
              <Tooltip content={<MarginTooltip />} cursor={{ fill: '#F3F5F8' }} />
              <Bar dataKey="dailyContributionMargin" radius={[6, 6, 0, 0]}>
                {source.map((entry) => (
                  <Cell key={entry.id} fill={BAR_COLORS[entry.id] ?? '#172B46'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#F2F4F7] pt-3 text-xs text-[#667085]">
          {source.map((item) => (
            <div key={item.id} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: BAR_COLORS[item.id] }}
                aria-hidden="true"
              />
              <span>
                {item.shortName}:{' '}
                <strong className="font-semibold text-[#1D2939] tabular-nums">
                  {formatCurrencyPEN(item.dailyContributionMargin)}
                </strong>
              </span>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
