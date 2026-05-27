/**
 * Scraper error hierarchy.
 *
 * Replaces the old `{ success: false, error: string }` pattern with typed
 * exceptions. The `scrape(client)` helper in `index.ts` catches them and
 * returns a `ScrapeResult` for callers that prefer the no-try/catch shape.
 */
export class BankError extends Error {
  constructor(
    public readonly bankId: string,
    message: string,
    public readonly step?: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Invalid credentials or session rejected by the bank. */
export class AuthError extends BankError {}

/** Bank is requesting a second factor (token, SMS, app) we cannot automate. */
export class TwoFactorError extends BankError {}

/** A captcha (hCaptcha, reCAPTCHA, etc.) blocked the flow. */
export class CaptchaError extends BankError {}

/** Network, browser, TLS-fingerprinting or other transport-layer failure. */
export class TransportError extends BankError {}

/** Bank response could not be parsed into the expected shape. */
export class ParseError extends BankError {}

/** Bank does not support the requested operation (e.g. exposes no credit cards). */
export class NotImplementedError extends BankError {}
