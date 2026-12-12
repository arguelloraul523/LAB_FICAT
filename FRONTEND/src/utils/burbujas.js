/**
 * UTIL — /utils/burbujas.js
 * Burbujas decorativas "tipo gaseosa" para encabezados (CSS puro).
 * Cada elemento define posición, tamaño, duración, desfase y vaivén.
 */

export const BURBUJAS = [
  { left: 5, size: 4, dur: 9, delay: -1, drift: 8, op: 0.5 },
  { left: 11, size: 6, dur: 12, delay: -6, drift: 12, op: 0.4 },
  { left: 18, size: 3, dur: 8, delay: -3, drift: 6, op: 0.6 },
  { left: 24, size: 7, dur: 14, delay: -9, drift: 14, op: 0.35 },
  { left: 31, size: 5, dur: 10, delay: -4, drift: 9, op: 0.45 },
  { left: 38, size: 4, dur: 11, delay: -8, drift: 7, op: 0.5 },
  { left: 45, size: 8, dur: 13, delay: -2, drift: 10, op: 0.3 },
  { left: 52, size: 3, dur: 7, delay: -5, drift: 5, op: 0.6 },
  { left: 58, size: 6, dur: 12, delay: -10, drift: 11, op: 0.4 },
  { left: 64, size: 4, dur: 9, delay: -7, drift: 8, op: 0.5 },
  { left: 71, size: 5, dur: 13, delay: -3, drift: 12, op: 0.4 },
  { left: 77, size: 3, dur: 8, delay: -11, drift: 6, op: 0.55 },
  { left: 83, size: 7, dur: 15, delay: -6, drift: 9, op: 0.3 },
  { left: 89, size: 4, dur: 10, delay: -2, drift: 7, op: 0.5 },
  { left: 94, size: 6, dur: 12, delay: -9, drift: 13, op: 0.35 },
  { left: 98, size: 3, dur: 9, delay: -5, drift: 5, op: 0.6 },
]

/** Devuelve los estilos en línea (variables CSS) de una burbuja. */
export function estiloBurbuja(b) {
  return {
    left: `${b.left}%`,
    width: `${b.size}px`,
    height: `${b.size}px`,
    '--dur': `${b.dur}s`,
    '--delay': `${b.delay}s`,
    '--drift': `${b.drift}px`,
    '--op': b.op,
  }
}
