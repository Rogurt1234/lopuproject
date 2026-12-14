export class CursorInputError extends Error {
  readonly status = 400;
  constructor(
    public readonly code: 'INVALID_CURSOR' | 'CURSOR_EXPIRED',
    message: string,
  ) {
    super(message);
    this.name = 'CursorInputError';
  }
}
