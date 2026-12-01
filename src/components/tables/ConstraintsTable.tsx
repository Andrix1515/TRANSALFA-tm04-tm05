import { CONSTRAINT_GROUPS } from '../../data/baseData';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

export function ConstraintsTable() {
  const totalConstraints = CONSTRAINT_GROUPS.reduce((acc, g) => acc + g.count, 0);

  return (
    <Card>
      <CardHeader
        title="Estructura de restricciones del modelo"
        subtitle={`Agrupación de las ${totalConstraints} restricciones operativas, financieras y de servicio`}
        action={<Badge variant="navy">{totalConstraints} restricciones totales</Badge>}
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Grupo de restricción
                </th>
                <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Cantidad
                </th>
                <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Ámbito
                </th>
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Descripción y formulación matemática
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {CONSTRAINT_GROUPS.map((group) => (
                <tr key={group.id} className="transition-colors hover:bg-[#F8FAFC]/70">
                  <td className="px-5 py-4 align-top">
                    <p className="font-semibold text-[#1D2939]">{group.name}</p>
                    <p className="mt-0.5 text-xs text-[#667085]">{group.category}</p>
                  </td>
                  <td className="px-4 py-4 align-top">
                    <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-[#315C85]/10 px-2 font-mono text-xs font-bold text-[#315C85] tabular-nums">
                      {group.count}
                    </span>
                  </td>
                  <td className="px-4 py-4 align-top text-xs text-[#475467]">{group.scope}</td>
                  <td className="px-5 py-4 align-top">
                    <p className="text-xs leading-relaxed text-[#475467]">{group.description}</p>
                    <div className="mt-2 rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 font-mono text-[11px] font-medium text-[#172B46]">
                      {group.expressionFormula}
                    </div>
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
