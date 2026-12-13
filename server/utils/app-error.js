export class AppError extends Error {
  constructor(code, details = []) {
    super(code);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }
}
