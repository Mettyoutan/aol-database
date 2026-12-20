export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface MysqlLikeError {
  code?: string;
  errno?: number;
  sqlMessage?: string;
}

export function mapMysqlError(err: unknown): AppError | null {
  if (!err || typeof err !== 'object') return null;
  const e = err as MysqlLikeError;

  // Foreign key constraint fails on DELETE / UPDATE parent row
  if (e.code === 'ER_ROW_IS_REFERENCED_2' || e.errno === 1451) {
    const refTableMatch = e.sqlMessage?.match(/`logistics_db`\.`([^`]+)`|`([^`]+)`, CONSTRAINT/);
    const referencingTable = refTableMatch?.[1] ?? refTableMatch?.[2];
    const message = referencingTable
      ? `Cannot delete or modify this record because it is still referenced by '${referencingTable}'. Remove or reassign dependent records first.`
      : 'Cannot delete or modify this record because other records still reference it.';
    return new AppError(409, message, 'FOREIGN_KEY_CONFLICT', {
      mysqlCode: e.code,
      referencingTable: referencingTable ?? null,
    });
  }

  // Foreign key constraint fails on INSERT / UPDATE child row
  if (e.code === 'ER_NO_REFERENCED_ROW_2' || e.errno === 1452) {
    const constraintMatch = e.sqlMessage?.match(/REFERENCES `([^`]+)`/);
    const targetTable = constraintMatch?.[1];
    const message = targetTable
      ? `Invalid reference: the specified key does not exist in '${targetTable}'.`
      : 'Invalid foreign key reference: referenced record does not exist.';
    return new AppError(400, message, 'INVALID_FOREIGN_KEY', {
      mysqlCode: e.code,
      referencedTable: targetTable ?? null,
    });
  }

  // Duplicate primary or unique key
  if (e.code === 'ER_DUP_ENTRY' || e.errno === 1062) {
    return new AppError(409, 'A record with this unique identifier already exists.', 'DUPLICATE_ENTRY', {
      mysqlCode: e.code,
      sqlMessage: e.sqlMessage,
    });
  }

  if (e.code === 'ER_DATA_TOO_LONG' || e.errno === 1406) {
    return new AppError(400, 'One or more field values exceed the maximum allowed length.', 'DATA_TOO_LONG');
  }

  return null;
}
