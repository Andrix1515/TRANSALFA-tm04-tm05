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

interface RouteDemandChartProps {
  milpMode?: SolvedModeResult;
}

interface RouteTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      route: string;
      valleRounds: number;
      puntaRounds: number;
      totalRounds: number;
      estimatedMargin: number;
    };
  }>;
}

function RouteTooltip({ active, payload }: RouteTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-[#1D2939]">Corredor {item.route}</p>
      <p className="mt-1 text-[#475467]">
        Franja Valle: <strong className="tabular-nums">{formatNumber(item.valleRounds)} vueltas</strong>
      </p>
      <p className="text-[#475467]">
        Franja Punta: <strong className="tabular-nums">{formatNumber(item.puntaRounds)} vueltas</strong>
      </p>
      <p className="mt-1 border-t border-[#F2F4F7] pt-1 font-medium text-[#172B46]">
        Total ruta: <span className="tabular-nums">{formatNumber(item.totalRounds)} vueltas</span> ·{' '}
        <span className="tabular-nums">{formatCurrencyPEN(item.estimatedMargin)}</span>
      </p>
    </div>
  );
}

export function RouteDemandChart({ milpMode }: RouteDemandChartProps) {
  const mode =
    milpMode ?? STATIC_AUDITED_MODES.find((m) => m.id === 'milp_global') ?? STATIC_AUDITED_MODES[1];

  const routes = ['TM-04', 'TM-05'] as const;
  const data = routes.map((r) => {
    const valleRounds = mode.allocations
      .filter((a) => a.route === r && a.timeBand === 'Valle')
      .reduce((acc, a) => acc + a.rounds, 0);
    const puntaRounds = mode.allocations
      .filter((a) => a.route === r && a.timeBand === 'Punta')
      .reduce((acc, a) => acc + a.rounds, 0);
    const bd = mode.routeBreakdown.find((b) => b.label === r);
    return {
      route: r,
      valleRounds,
      puntaRounds,
      totalRounds: valleRounds + puntaRounds,
      estimatedMargin: bd?.estimatedMargin ?? 0,
    };
  });

  return (
    <Card>
      <CardHeader
        title="Distribución de vueltas por ruta"
        subtitle="Vueltas programadas en TM-04 y TM-05 desagregadas por franja (MILP global)"
        action={<Badge variant="navy">303 vueltas totales</Badge>}
      />
      <CardBody>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 12, right: 16, left: 4, bottom: 4 }} barSize={56}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="route"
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
              <Tooltip content={<RouteTooltip />} cursor={{ fill: '#F3F5F8' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="valleRounds" name="Vueltas en Valle" stackId="rounds" fill="#315C85" />
              <Bar
                dataKey="puntaRounds"
                name="Vueltas en Punta"
                stackId="rounds"
                fill="#172B46"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#F2F4F7] pt-3 text-xs text-[#667085]">
          {data.map((d) => (
            <span key={d.route}>
              {d.route}:{' '}
              <strong className="text-[#1D2939] tabular-nums">
                {d.totalRounds} vueltas ({d.valleRounds} Valle + {d.puntaRounds} Punta)
              </strong>
            </span>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
