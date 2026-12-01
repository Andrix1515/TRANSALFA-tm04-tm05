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
import { VEHICLES } from '../../data/baseData';
import { STATIC_AUDITED_MODES } from '../../data/optimizationResults';
import type { SolvedModeResult } from '../../types';
import { formatCurrencyPEN, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface FleetDistributionChartProps {
  milpMode?: SolvedModeResult;
}

interface FleetTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      name: string;
      rounds: number;
      units: number;
      estimatedMargin: number;
    };
  }>;
}

function FleetTooltip({ active, payload }: FleetTooltipProps) {
  if (!active || !payload?.length) return null;
  const v = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-[#1D2939]">Flota {v.name}</p>
      <p className="mt-1 text-[#475467]">
        Vueltas asignadas: <strong className="tabular-nums">{formatNumber(v.rounds)}</strong>
      </p>
      <p className="text-[#475467]">
        Unidades en flota: <strong className="tabular-nums">{v.units}</strong>
      </p>
      <p className="text-[#475467]">
        Margen aportado:{' '}
        <strong className="tabular-nums">{formatCurrencyPEN(v.estimatedMargin)}</strong>
      </p>
    </div>
  );
}

export function FleetDistributionChart({ milpMode }: FleetDistributionChartProps) {
  const mode =
    milpMode ?? STATIC_AUDITED_MODES.find((m) => m.id === 'milp_global') ?? STATIC_AUDITED_MODES[1];

  const data = VEHICLES.map((v) => {
    const bd = mode.vehicleBreakdown.find((b) => b.label === v.name);
    return {
      name: v.name,
      rounds: bd?.rounds ?? 0,
      units: v.units,
      estimatedMargin: bd?.estimatedMargin ?? 0,
    };
  });

  const totalRounds = data.reduce((acc, d) => acc + d.rounds, 0);

  return (
    <Card>
      <CardHeader
        title="Distribución de vueltas por tipo de vehículo"
        subtitle={`Asignación óptima (${mode.shortName}): ${formatNumber(totalRounds)} vueltas totales`}
        action={<Badge variant="success">MILP Global</Badge>}
      />
      <CardBody>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 4 }} barSize={38}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#475467', fontSize: 12 }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="rounds"
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <YAxis
                yAxisId="units"
                orientation="right"
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={38}
              />
              <Tooltip content={<FleetTooltip />} cursor={{ fill: '#F3F5F8' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar
                yAxisId="rounds"
                dataKey="rounds"
                name="Vueltas programadas"
                fill="#172B46"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                yAxisId="units"
                dataKey="units"
                name="Unidades disponibles"
                fill="#315C85"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#F2F4F7] pt-3 text-xs text-[#667085]">
          {data.map((d) => (
            <span key={d.name}>
              {d.name}: <strong className="text-[#1D2939] tabular-nums">{d.rounds} vueltas</strong>
            </span>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
