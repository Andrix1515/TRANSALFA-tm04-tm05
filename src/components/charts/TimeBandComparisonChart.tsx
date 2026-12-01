import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { STATIC_AUDITED_MODES } from '../../data/optimizationResults';
import type { SolvedModeResult } from '../../types';
import { formatCurrencyPEN, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface TimeBandComparisonChartProps {
  milpMode?: SolvedModeResult;
}

interface BandTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      band: string;
      tm04Rounds: number;
      tm05Rounds: number;
      totalRounds: number;
      estimatedMargin: number;
    };
  }>;
}

function BandTooltip({ active, payload }: BandTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-[#1D2939]">{item.band}</p>
      <p className="mt-1 text-[#475467]">
        TM-04: <strong className="tabular-nums">{formatNumber(item.tm04Rounds)} vueltas</strong>
      </p>
      <p className="text-[#475467]">
        TM-05: <strong className="tabular-nums">{formatNumber(item.tm05Rounds)} vueltas</strong>
      </p>
      <p className="mt-1 border-t border-[#F2F4F7] pt-1 font-medium text-[#172B46]">
        Total franja: <span className="tabular-nums">{formatNumber(item.totalRounds)} vueltas</span> ·{' '}
        <span className="tabular-nums">{formatCurrencyPEN(item.estimatedMargin)}</span>
      </p>
    </div>
  );
}

export function TimeBandComparisonChart({ milpMode }: TimeBandComparisonChartProps) {
  const mode =
    milpMode ?? STATIC_AUDITED_MODES.find((m) => m.id === 'milp_global') ?? STATIC_AUDITED_MODES[1];

  const bands = [
    { id: 'Valle' as const, label: 'Valle (9 h · 17 km/h)' },
    { id: 'Punta' as const, label: 'Punta (5 h · 14 km/h)' },
  ];

  const data = bands.map((b) => {
    const tm04Rounds = mode.allocations
      .filter((a) => a.timeBand === b.id && a.route === 'TM-04')
      .reduce((acc, a) => acc + a.rounds, 0);
    const tm05Rounds = mode.allocations
      .filter((a) => a.timeBand === b.id && a.route === 'TM-05')
      .reduce((acc, a) => acc + a.rounds, 0);
    const bd = mode.timeBandBreakdown.find((x) => x.label === b.id);
    return {
      band: b.label,
      tm04Rounds,
      tm05Rounds,
      totalRounds: tm04Rounds + tm05Rounds,
      estimatedMargin: bd?.estimatedMargin ?? 0,
    };
  });

  return (
    <Card>
      <CardHeader
        title="Comparación de franjas Valle y Punta"
        subtitle="Vueltas asignadas por corredor en cada periodo operativo (MILP global)"
        action={<Badge variant="neutral">9 h Valle · 5 h Punta</Badge>}
      />
      <CardBody>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 4 }} barSize={44}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="band"
                tick={{ fill: '#475467', fontSize: 12 }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip content={<BandTooltip />} cursor={{ fill: '#F3F5F8' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="tm04Rounds" name="TM-04 (vueltas)" fill="#168568" radius={[5, 5, 0, 0]} />
              <Bar dataKey="tm05Rounds" name="TM-05 (vueltas)" fill="#315C85" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#F2F4F7] pt-3 text-xs text-[#667085]">
          {data.map((d) => (
            <span key={d.band}>
              {d.band}: <strong className="text-[#1D2939] tabular-nums">{d.totalRounds} vueltas</strong>{' '}
              ({formatCurrencyPEN(d.estimatedMargin)})
            </span>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
