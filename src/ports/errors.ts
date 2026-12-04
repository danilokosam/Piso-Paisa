/**
 * Errors that adapters translate vendor failures into, so the application layer
 * never has to know about Postgres codes or HTTP statuses.
 */
export class NotFoundError extends Error {
  override readonly name = 'NotFoundError';
}

export class ConflictError extends Error {
  override readonly name = 'ConflictError';
}

/** The caller is not allowed to perform the operation (e.g. not an admin). */
export class ForbiddenError extends Error {
  override readonly name = 'ForbiddenError';
}

/** The backing service failed or returned data that violates the domain schema. */
export class DataSourceError extends Error {
  override readonly name = 'DataSourceError';
}
