import { NotImplementedError } from "./errors.js";
import { InMemorySessionStore, type SessionStore } from "./session.js";
import type { Transport } from "./transport.js";
import type {
  Balance,
  BankCredentials,
  CreditCard,
  DateRange,
  Movement,
  ScrapeResult,
} from "./types.js";

export interface BankClientOptions {
  credentials: BankCredentials;
  transport: Transport;
  session?: SessionStore;
  /** Progress callback for surfacing status to the user. */
  onProgress?: (step: string) => void;
  /** Callback invoked on every debug line. */
  onDebug?: (line: string) => void;
}

export interface ScrapeAllOptions {
  /** Skip account and credit-card movements. Useful to list products only. */
  skipMovements?: boolean;
  /** Date range for movements. If omitted, each bank uses its own default. */
  range?: DateRange;
  /** Which credit-card movements to fetch. Defaults to both. */
  creditCardSources?: Array<"billed" | "unbilled">;
}

/**
 * Base class for bank clients. Each bank extends this class and implements
 * whatever methods its backend supports. Unimplemented methods throw
 * `NotImplementedError` and the `scrapeAll()` orchestrator silently skips them.
 *
 * Usage:
 * ```ts
 * const client = new BChileClient({ credentials, transport });
 * const result = await client.scrapeAll();
 * ```
 *
 * Or — for granular consumption:
 * ```ts
 * await client.login();
 * const accounts = await client.getAccounts();
 * const movs = await client.getAccountMovements(accounts[0].id);
 * await client.logout();
 * ```
 */
export abstract class BankClient {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly url: string;

  protected readonly transport: Transport;
  protected readonly session: SessionStore;
  protected readonly credentials: BankCredentials;
  protected readonly onProgress?: (step: string) => void;
  protected readonly onDebug?: (line: string) => void;
  protected readonly debugLog: string[] = [];

  constructor(opts: BankClientOptions) {
    this.transport = opts.transport;
    this.session = opts.session ?? new InMemorySessionStore();
    this.credentials = opts.credentials;
    this.onProgress = opts.onProgress;
    this.onDebug = opts.onDebug;
  }

  protected progress(step: string): void {
    this.onProgress?.(step);
    this.debug(step);
  }

  protected debug(line: string): void {
    this.debugLog.push(line);
    this.onDebug?.(line);
  }

  /** Authenticate against the bank. Must leave the session ready for other operations. */
  abstract login(): Promise<void>;

  /** Close the session. Idempotent; must not throw if already closed. */
  abstract logout(): Promise<void>;

  /** List accounts (checking, savings, sight, lines of credit). */
  getAccounts(): Promise<Balance[]> {
    throw new NotImplementedError(this.id, "getAccounts not implemented", "getAccounts");
  }

  /** Movements for an account in the given range (or the bank's default). */
  getAccountMovements(_accountId: string, _range?: DateRange): Promise<Movement[]> {
    throw new NotImplementedError(this.id, "getAccountMovements not implemented", "getAccountMovements");
  }

  /** List credit cards with their credit lines. */
  getCreditCards(): Promise<CreditCard[]> {
    throw new NotImplementedError(this.id, "getCreditCards not implemented", "getCreditCards");
  }

  /** Movements for a credit card, billed or unbilled. */
  getCreditCardMovements(
    _cardId: string,
    _source: "billed" | "unbilled",
  ): Promise<Movement[]> {
    throw new NotImplementedError(
      this.id,
      "getCreditCardMovements not implemented",
      "getCreditCardMovements",
    );
  }

  /**
   * Helper that orchestrates login → fetch products + movements → logout.
   * Catches NotImplementedError from optional getters so that, for example, a
   * bank without credit cards still returns its accounts.
   */
  async scrapeAll(opts: ScrapeAllOptions = {}): Promise<ScrapeResult> {
    const sources = opts.creditCardSources ?? ["billed", "unbilled"];

    await this.transport.start();
    try {
      await this.login();
      try {
        const accounts = await this.collectAccounts(opts);
        const creditCards = await this.collectCreditCards(sources, opts);

        return {
          success: true,
          bank: this.id,
          accounts,
          creditCards,
          debug: this.debugLog.join("\n"),
        };
      } finally {
        await this.logout().catch((e: unknown) => {
          this.debug(`logout failed: ${e instanceof Error ? e.message : String(e)}`);
        });
      }
    } finally {
      await this.transport.stop().catch((e: unknown) => {
        this.debug(`transport.stop failed: ${e instanceof Error ? e.message : String(e)}`);
      });
    }
  }

  private async collectAccounts(opts: ScrapeAllOptions): Promise<Balance[]> {
    let accounts: Balance[];
    try {
      accounts = await this.getAccounts();
    } catch (e) {
      if (e instanceof NotImplementedError) {
        this.debug(`getAccounts not supported by ${this.id}`);
        return [];
      }
      throw e;
    }

    if (opts.skipMovements) return accounts;

    for (const acc of accounts) {
      try {
        acc.movements = await this.getAccountMovements(acc.id, opts.range);
      } catch (e) {
        if (e instanceof NotImplementedError) continue;
        throw e;
      }
    }
    return accounts;
  }

  private async collectCreditCards(
    sources: Array<"billed" | "unbilled">,
    opts: ScrapeAllOptions,
  ): Promise<CreditCard[]> {
    let cards: CreditCard[];
    try {
      cards = await this.getCreditCards();
    } catch (e) {
      if (e instanceof NotImplementedError) {
        this.debug(`getCreditCards not supported by ${this.id}`);
        return [];
      }
      throw e;
    }

    if (opts.skipMovements) return cards;

    for (const card of cards) {
      const movs: Movement[] = [];
      for (const src of sources) {
        try {
          const m = await this.getCreditCardMovements(card.id, src);
          movs.push(...m);
        } catch (e) {
          if (e instanceof NotImplementedError) continue;
          throw e;
        }
      }
      card.movements = [...(card.movements ?? []), ...movs];
    }
    return cards;
  }
}
