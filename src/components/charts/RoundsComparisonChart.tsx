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
import { OPTIMIZATION_RESULTS } from '../../data/optimizationResults';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface RoundsTooltipProps {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
  }>;
  label?: string;
}

function RoundsTooltip({ active, payload, label }: RoundsTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs shadow-md">
      <p className="font-semibold text-[#1D2939]">{label}</p>
      <div className="mt-1.5 space-y-1">
        {payload.map((item) => (
          <p key={item.name} className="text-[#475467]">
            {item.name}: <strong className="tabular-nums">{item.value}</strong>
          </p>
        ))}
      </div>
    </div>
  );
}

export function RoundsComparisonChart() {
  const integerModes = OPTIMIZATION_RESULTS.filter(
    (r) => r.scheduledRounds !== null && r.activeCombinations !== null,
  ).map((r) => ({
    name: r.shortName,
    vueltas: r.scheduledRounds as number,
    combinaciones: r.activeCombinations as number,
  }));

  return (
    <Card>
      <CardHeader
        title="Distribución de vueltas y combinaciones activas (soluciones enteras)"
        subtitle="Comparación entre MILP entero global y Plan entero operativo simplificado"
        action={<Badge variant="success">Datos enteros auditados</Badge>}
      />
      <CardBody>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={integerModes}
              margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              barSize={44}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#475467', fontSize: 12 }}
                axisLine={{ stroke: '#E4E7EC' }}
                tickLine={false}
              />
              <YAxis
                yAxisId="rounds"
                domain={[295, 305]}
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <YAxis
                yAxisId="combos"
                orientation="right"
                domain={[0, 12]}
                tick={{ fill: '#667085', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={38}
              />
              <Tooltip content={<RoundsTooltip />} cursor={{ fill: '#F3F5F8' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar
                yAxisId="rounds"
                dataKey="vueltas"
                name="Vueltas programadas"
                fill="#172B46"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                yAxisId="combos"
                dataKey="combinaciones"
                name="Combinaciones activas (de 12)"
                fill="#168568"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="mt-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#667085]">
          Nota: El modo <strong className="text-[#1D2939]">LP continuo</strong> no se grafica en
          vueltas discretas al admitir valores fraccionarios en las variables de decisión.
        </p>
      </CardBody>
    </Card>
  );
}
