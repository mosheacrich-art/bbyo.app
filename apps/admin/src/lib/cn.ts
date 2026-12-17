import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Une clases de Tailwind sin duplicados. */
export function cn(...clases: ClassValue[]) {
  return twMerge(clsx(clases));
}
