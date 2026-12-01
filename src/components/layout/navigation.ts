import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookOpen,
  Bus,
  Cpu,
  GitCompare,
  LayoutDashboard,
  Route as RouteIcon,
  Sigma,
  SlidersHorizontal,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

export interface NavGroup {
  section: string;
  items: NavItem[];
}

export const NAVIGATION_GROUPS: NavGroup[] = [
  {
    section: 'GENERAL',
    items: [
      {
        label: 'Dashboard',
        path: '/',
        icon: LayoutDashboard,
        description: 'Resumen de la programación operativa de la flota',
      },
    ],
  },
  {
    section: 'ANÁLISIS',
    items: [
      {
        label: 'Modelo matemático',
        path: '/modelo-matematico',
        icon: Sigma,
        description: 'Variables de decisión, parámetros y restricciones',
      },
      {
        label: 'Optimización',
        path: '/optimizacion',
        icon: Cpu,
        description: 'Modos de solución LP y MILP de referencia',
      },
      {
        label: 'Simulador de escenarios',
        path: '/simulador',
        icon: SlidersHorizontal,
        description: 'Configuración de parámetros para simulación futura',
      },
      {
        label: 'Comparación de resultados',
        path: '/comparacion',
        icon: GitCompare,
        description: 'Contraste cuantitativo entre soluciones auditadas',
      },
    ],
  },
  {
    section: 'OPERACIONES',
    items: [
      {
        label: 'Rutas y franjas',
        path: '/rutas-franjas',
        icon: RouteIcon,
        description: 'Corredores TM-04, TM-05 y franjas Valle / Punta',
      },
      {
        label: 'Flota vehicular',
        path: '/flota',
        icon: Bus,
        description: 'Especificaciones operativas de County, Rosa y Coaster',
      },
    ],
  },
  {
    section: 'SISTEMA',
    items: [
      {
        label: 'Información del estudio',
        path: '/informacion-estudio',
        icon: BookOpen,
        description: 'Metodología, fuentes y limitaciones académicas',
      },
    ],
  },
];

export const ROUTE_TITLES: Record<string, { title: string; group: string }> = {
  '/': { title: 'Dashboard', group: 'General' },
  '/modelo-matematico': { title: 'Modelo matemático', group: 'Análisis' },
  '/optimizacion': { title: 'Optimización', group: 'Análisis' },
  '/simulador': { title: 'Simulador de escenarios', group: 'Análisis' },
  '/comparacion': { title: 'Comparación de resultados', group: 'Análisis' },
  '/rutas-franjas': { title: 'Rutas y franjas', group: 'Operaciones' },
  '/flota': { title: 'Flota vehicular', group: 'Operaciones' },
  '/informacion-estudio': { title: 'Información del estudio', group: 'Sistema' },
};

export { BarChart3 };
