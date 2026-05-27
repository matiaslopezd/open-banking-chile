/**
 * Abstraction of the transport used by a BankClient.
 *
 * Two planned implementations:
 *   - HttpTransport: plain fetch + cookie jar. For banks whose API we know.
 *   - BrowserTransport: Playwright. For banks whose login or data is only
 *     reachable through the DOM, or that require real JS execution / TLS
 *     fingerprinting.
 *
 * This file only defines the contracts. Concrete implementations arrive with
 * the first bank that needs them (bchile for HttpTransport, scotiabank /
 * falabella for BrowserTransport).
 */
export type TransportKind = "http" | "browser";

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  url: string;
  headers?: Record<string, string>;
  /** JSON-serializable value or pre-formatted string. */
  body?: unknown;
  searchParams?: Record<string, string | number | boolean | undefined>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
}

export interface HttpResponse<T = unknown> {
  status: number;
  headers: Record<string, string>;
  data: T;
}

/** Endpoint to intercept when using a BrowserTransport. */
export interface EndpointConfig {
  /** Unique identifier used to retrieve captured responses. */
  id: string;
  /** URL prefix — every request whose URL starts with this string is captured. */
  urlPrefix: string;
}

export interface Interceptor {
  /** All responses captured so far for the given endpoint id. */
  getAll(id: string): unknown[];
  /**
   * Wait until at least one response has been captured or the timeout elapses.
   * Returns the captured responses (may be empty on timeout).
   */
  waitFor(id: string, timeoutMs?: number): Promise<unknown[]>;
}

/** Base contract — every implementation exposes request() for HTTP. */
export interface Transport {
  readonly kind: TransportKind;
  /** Initialize resources (launch browser, open cookie jar, ...). Idempotent. */
  start(): Promise<void>;
  /** Release resources. Idempotent. */
  stop(): Promise<void>;
  /** Perform an HTTP request. On BrowserTransport it runs inside the page context. */
  request<T = unknown>(opts: RequestOptions): Promise<HttpResponse<T>>;
}

export interface HttpTransport extends Transport {
  readonly kind: "http";
}

/**
 * Transport backed by a real browser (Playwright).
 *
 * The contract keeps references to `page` and the browser as `unknown` to
 * avoid coupling this file to a specific SDK version. Concrete implementations
 * type things strictly internally, and BankClients that need DOM access cast
 * when required.
 */
export interface BrowserTransport extends Transport {
  readonly kind: "browser";
  /** Active page (concrete Playwright type in the implementation). */
  readonly page: unknown;
  /** Install fetch/XHR interception for the given endpoints. */
  intercept(endpoints: EndpointConfig[]): Promise<Interceptor>;
  /** Take a screenshot when the transport has persistence configured. */
  screenshot(name: string): Promise<void>;
}
