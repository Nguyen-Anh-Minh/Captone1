/** Error body returned by the Core exception filter: { code, message }. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'ApiError';
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}
