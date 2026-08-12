/**
 * Business rule error — surfaced to the client with a Persian message
 * instead of a raw backend error.
 */
export class BizError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "BizError";
    this.status = status;
  }
}
