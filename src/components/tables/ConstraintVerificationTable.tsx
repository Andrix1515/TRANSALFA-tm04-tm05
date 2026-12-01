import { CheckCircle2, XCircle } from 'lucide-react';
import type { ConstraintEvaluation } from '../../types';
import { formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface ConstraintVerificationTableProps {
  constraints: ConstraintEvaluation[];
  modeLabel: string;
}

export function ConstraintVerificationTable({
  constraints,
  modeLabel,
}: ConstraintVerificationTableProps) {
  if (!constraints.length) return null;
  const allOk = constraints.every((c) => c.satisfied);

  return (
    <Card>
      <CardHeader
        title={`Verificación de las ${constraints.length} restricciones — ${modeLabel}`}
        subtitle="Consumo calculado (LHS) frente a límite operativo (RHS) y holgura resultante"
        action={
          <Badge variant={allOk ? 'success' : 'warning'}>
            {allOk ? '16 / 16 restricciones cumplidas' : 'Con restricciones incumplidas'}
          </Badge>
        }
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                  #
                </th>
                <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                  Restricción
                </th>
                <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                  Grupo
                </th>
                <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                  Valor (LHS)
                </th>
                <th className="px-3 py-2.5 text-center font-semibold tracking-wider text-[#667085] uppercase">
                  Rel.
                </th>
                <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                  Límite (RHS)
                </th>
                <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                  Holgura / Exc.
                </th>
                <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {constraints.map((c) => (
                <tr key={c.index} className="hover:bg-[#F8FAFC]/70">
                  <td className="px-4 py-2.5 font-mono text-[#667085]">{c.index}</td>
                  <td className="px-4 py-2.5 font-medium text-[#1D2939]">{c.name}</td>
                  <td className="px-4 py-2.5 text-[#667085]">{c.group}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#172B46] tabular-nums">
                    {formatNumber(c.lhs, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-[#667085]">{c.operator}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#475467] tabular-nums">
                    {formatNumber(c.rhs, 2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#475467] tabular-nums">
                    {formatNumber(c.slack, 2)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {c.satisfied ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#168568]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        OK
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-[#A86819]">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Excedido
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
