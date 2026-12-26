/** An error whose message is safe to show to the visitor. */
export class HttpError extends Error {
  constructor(status, message, field) {
    super(message)
    this.status = status
    this.field = field
  }
}
