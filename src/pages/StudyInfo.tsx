import { AlertTriangle, BookOpen, CheckCircle2, Compass, Layers, Target } from 'lucide-react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { Badge } from '../components/ui/Badge';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { STUDY_INFO_SECTIONS, STUDY_METADATA } from '../data/baseData';

export function StudyInfo() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Información del estudio
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Ficha metodológica, alcance, fuentes de información y limitaciones de la investigación
          </p>
        </div>
        <Badge variant="info">{STUDY_METADATA.studyType}</Badge>
      </div>

      {/* Academic declaration */}
      <div className="flex items-start gap-3.5 rounded-xl border border-[#D99035]/35 bg-[#FEF6EB] p-4 text-xs text-[#7A4A0E]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D99035]" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-[#5E3808]">
            Naturaleza académica y alcance de las estimaciones
          </p>
          <p className="leading-relaxed">
            Este proyecto corresponde a una investigación académica en investigación operativa
            aplicada al transporte urbano (caso de estudio: Trans Alfa). Todos los resultados
            constituyen estimaciones matemáticas condicionadas a los parámetros y supuestos del
            modelo, y no representan información contable o financiera oficial de la empresa.
          </p>
        </div>
      </div>

      {/* Project & Objective */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Proyecto y objetivo general"
            subtitle={STUDY_INFO_SECTIONS.projectName}
          />
          <CardBody className="space-y-4 text-sm leading-relaxed text-[#475467]">
            <div className="flex items-start gap-3">
              <Target className="mt-1 h-4 w-4 shrink-0 text-[#172B46]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#172B46] uppercase">
                  Objetivo general
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  {STUDY_INFO_SECTIONS.generalObjective}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#E4E7EC] pt-4">
              <Compass className="mt-1 h-4 w-4 shrink-0 text-[#315C85]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#172B46] uppercase">
                  Alcance operativo
                </p>
                <p className="mt-1 text-xs leading-relaxed">{STUDY_INFO_SECTIONS.scope}</p>
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Rutas estudiadas y metodología de optimización"
            subtitle="Arquitectura analítica LP y MILP"
          />
          <CardBody className="space-y-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#172B46] uppercase">
                Rutas analizadas
              </p>
              <ul className="mt-2 space-y-1.5">
                {STUDY_INFO_SECTIONS.studiedRoutes.map((route) => (
                  <li key={route} className="flex items-center gap-2 text-xs text-[#475467]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#168568]" aria-hidden="true" />
                    <span>{route}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#E4E7EC] pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#172B46] uppercase">
                <Layers className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                <span>Metodología de optimización</span>
              </div>
              <ul className="mt-2 space-y-2">
                {STUDY_INFO_SECTIONS.methodology.map((item) => (
                  <li key={item} className="text-xs leading-relaxed text-[#475467]">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Data sources distinction */}
      <Card>
        <CardHeader
          title="Diferenciación de fuentes de información"
          subtitle="Distinción transparente entre datos públicos, observaciones y estimaciones del estudio"
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {STUDY_INFO_SECTIONS.dataSourcesDistinction.map((source) => (
              <div
                key={source.label}
                className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#315C85]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#172B46]">{source.label}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#475467]">{source.detail}</p>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Limitations */}
      <Card>
        <CardHeader
          title="Limitaciones del estudio"
          subtitle="Condiciones metodológicas bajo las cuales deben interpretarse los resultados"
        />
        <CardBody>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {STUDY_INFO_SECTIONS.limitations.map((limitation) => (
              <li
                key={limitation}
                className="rounded-lg border border-[#E4E7EC] bg-white p-3.5 text-xs leading-relaxed text-[#475467]"
              >
                {limitation}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <DisclaimerBanner />
    </div>
  );
}
