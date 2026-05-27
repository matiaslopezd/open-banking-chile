import { BankError } from "./errors.js";
import type { BankClient } from "./bank-client.js";
import type { ScrapeAllOptions } from "./bank-client.js";
import type { ScrapeResult } from "./types.js";

export { BankClient } from "./bank-client.js";
export type { BankClientOptions, ScrapeAllOptions } from "./bank-client.js";

export {
  BankError,
  AuthError,
  TwoFactorError,
  CaptchaError,
  TransportError,
  ParseError,
  NotImplementedError,
} from "./errors.js";

export { InMemorySessionStore } from "./session.js";
export type { SessionStore, SerializedSession } from "./session.js";

export type {
  Transport,
  HttpTransport,
  BrowserTransport,
  TransportKind,
  RequestOptions,
  HttpResponse,
  EndpointConfig,
  Interceptor,
} from "./transport.js";

export {
  MOVEMENT_SOURCE,
  CARD_OWNER,
  ACCOUNT_TYPE,
} from "./types.js";

export type {
  Movement,
  MovementSource,
  CardOwner,
  AccountType,
  Balance,
  CreditCard,
  BankCredentials,
  DateRange,
  ScrapeResult,
} from "./types.js";

/**
 * Wraps `BankClient.scrapeAll()` so it returns a `ScrapeResult` with
 * `success: false` instead of throwing. Useful for callers that prefer
 * branching over try/catch (the CLI, for instance).
 */
export async function scrape(
  client: BankClient,
  opts?: ScrapeAllOptions,
): Promise<ScrapeResult> {
  try {
    return await client.scrapeAll(opts);
  } catch (err) {
    const isBankError = err instanceof BankError;
    return {
      success: false,
      bank: client.id,
      error: err instanceof Error ? err.message : String(err),
      errorKind: isBankError ? err.name : undefined,
    };
  }
}
