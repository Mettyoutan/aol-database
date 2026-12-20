import { z } from 'zod';
import type { SqlParam } from '../config/db.js';
import { AppError } from './errors.js';

export function nullableString(maxLen?: number) {
  const base = maxLen ? z.string().max(maxLen) : z.string();
  return z
    .union([base, z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      const trimmed = v.trim();
      return trimmed === '' ? null : trimmed;
    });
}

export function nullableNumber(options?: { min?: number }) {
  let numSchema = z.number().finite();
  if (options?.min !== undefined) {
    numSchema = numSchema.min(options.min);
  }
  return z
    .union([numSchema, z.string(), z.null()])
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (trimmed === '') return null;
        const n = Number(trimmed);
        if (!Number.isFinite(n)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected a finite number' });
          return z.NEVER;
        }
        if (options?.min !== undefined && n < options.min) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Number must be greater than or equal to ${options.min}`,
          });
          return z.NEVER;
        }
        return n;
      }
      return v;
    });
}

export function getParamString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim();
  return (value ?? '').trim();
}

export function getQueryString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  return '';
}

export function toNullableNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export interface UpdateColumnDef {
  key: string;
  column?: string;
}

/**
 * Build parameterized SET clauses from a validated partial update payload.
 * Column names are strictly taken from the caller's static allowlist and backtick-quoted.
 */
export function buildUpdateSet(
  payload: Record<string, unknown>,
  columns: readonly (string | UpdateColumnDef)[],
): { setSql: string; params: SqlParam[] } {
  const clauses: string[] = [];
  const params: SqlParam[] = [];

  for (const colDef of columns) {
    const key = typeof colDef === 'string' ? colDef : colDef.key;
    const column = typeof colDef === 'string' ? colDef : (colDef.column ?? colDef.key);
    if (Object.prototype.hasOwnProperty.call(payload, key) && payload[key] !== undefined) {
      clauses.push(`\`${column}\` = ?`);
      params.push((payload[key] ?? null) as SqlParam);
    }
  }

  if (clauses.length === 0) {
    throw new AppError(400, 'At least one updatable field must be provided.', 'EMPTY_UPDATE');
  }

  return { setSql: clauses.join(', '), params };
}
