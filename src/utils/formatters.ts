import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formatea montos en soles peruanos con separador de miles por espacio y coma decimal,
 * alineado con la notación auditada del estudio (ej. S/ 38 956,28).
 */
export function formatCurrencyPEN(value: number, decimals = 2): string {
  const fixed = value.toFixed(decimals);
  const [integerPart, decimalPart] = fixed.split('.');
  const formattedInt = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimals > 0 ? `S/ ${formattedInt},${decimalPart}` : `S/ ${formattedInt}`;
}

export function formatNumber(value: number, decimals = 0): string {
  const fixed = value.toFixed(decimals);
  const [integerPart, decimalPart] = fixed.split('.');
  const formattedInt = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimals > 0 && decimalPart ? `${formattedInt},${decimalPart}` : formattedInt;
}

export function formatPercent(value: number, decimals = 2, includeSign = false): string {
  const sign = includeSign && value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, decimals)} %`;
}
