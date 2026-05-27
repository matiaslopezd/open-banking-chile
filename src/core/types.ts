/** Origin of a movement — account vs. credit card (billed / unbilled). */
export const MOVEMENT_SOURCE = {
  account: "account",
  credit_card_unbilled: "credit_card_unbilled",
  credit_card_billed: "credit_card_billed",
} as const;

export type MovementSource = (typeof MOVEMENT_SOURCE)[keyof typeof MOVEMENT_SOURCE];

/** Primary cardholder vs. additional cardholder on a credit card. */
export const CARD_OWNER = {
  titular: "titular",
  adicional: "adicional",
} as const;

export type CardOwner = (typeof CARD_OWNER)[keyof typeof CARD_OWNER];

/** Type of banking product that holds a balance. */
export const ACCOUNT_TYPE = {
  /** Checking account (cuenta corriente). */
  checking_account: "checking_account",
  /** Savings account (cuenta de ahorro). */
  savings_account: "savings_account",
  /** Sight / demand account (cuenta vista). */
  sight_account: "sight_account",
  /** Line of credit (línea de crédito). */
  line_of_credit: "line_of_credit",
  /** Unknown or unclassifiable. */
  unknown: "unknown",
} as const;

export type AccountType = (typeof ACCOUNT_TYPE)[keyof typeof ACCOUNT_TYPE];

/** A single bank movement. */
export interface Movement {
  /** Movement date in dd-mm-yyyy format. */
  date: string;
  /** Human-readable description (without source prefixes). */
  description: string;
  /** Amount: positive = credit (deposit), negative = debit (expense). */
  amount: number;
  /** Running balance after this movement. For credit cards typically 0 or absent. */
  balance: number;
  /** Source: account, billed CC or unbilled CC. */
  source: MovementSource;
  /** Credit-card only: primary vs. additional cardholder. */
  owner?: CardOwner;
  /** Card identifier (e.g. "****8335") — useful when there are multiple cards. */
  card?: string;
  /** Installments (e.g. "01/01", "02/06"). */
  installments?: string;
  /** Total purchase amount when paid in installments. */
  totalAmount?: number;
}

/** A balance-bearing banking product (checking, savings, sight, line of credit). */
export interface Balance {
  /** Stable identifier of the product (e.g. "****2706"). Used to request movements. */
  id: string;
  /** Account type. */
  type: AccountType;
  /** Human-readable label (e.g. "Cuenta Corriente ****2706"). */
  label?: string;
  /** Current balance in the account's currency. */
  balance?: number;
  /** ISO currency code (CLP, USD, ...). */
  currency?: string;
  /** Movements for the requested period. */
  movements?: Movement[];
}

/** A credit card product. */
export interface CreditCard {
  /** Stable identifier of the card (e.g. "****5824"). */
  id: string;
  /** Human-readable label (e.g. "Mastercard Black ****5824"). */
  label: string;
  /** Domestic credit line. */
  national?: { used: number; available: number; total: number };
  /** International credit line. */
  international?: { used: number; available: number; total: number; currency: string };
  /** Current billing period (e.g. "Febrero 2026"). */
  billingPeriod?: string;
  /** Next billing date in dd-mm-yyyy format. */
  nextBillingDate?: string;
  /** Next payment due date in dd-mm-yyyy format. */
  nextDueDate?: string;
  /** Expenses for the current (unbilled) period. */
  periodExpenses?: number;
  /** Last billed statement. */
  lastStatement?: {
    billingDate: string;
    billedAmount: number;
    dueDate: string;
    minimumPayment?: number;
  };
  /** Movements (billed + unbilled depending on what was requested). */
  movements?: Movement[];
}

/** Minimum credentials required to authenticate against a Chilean bank. */
export interface BankCredentials {
  /** Account holder's RUT with or without formatting (e.g. "12345678-9" or "123456789"). */
  rut: string;
  /** Online-banking password. */
  password: string;
}

/** Date range used to filter movements. */
export interface DateRange {
  from: Date;
  to: Date;
}

/**
 * Aggregated result returned by `BankClient.scrapeAll()`.
 *
 * Banks that throw typed errors can be wrapped via the `scrape(client)` helper
 * when callers prefer this shape instead of try/catch.
 */
export interface ScrapeResult {
  success: boolean;
  bank: string;
  accounts?: Balance[];
  creditCards?: CreditCard[];
  /** Error message when `success` is false. */
  error?: string;
  /** Name of the error class (AuthError, CaptchaError, ...). */
  errorKind?: string;
  /** Base64-encoded screenshot when the transport supports it. */
  screenshot?: string;
  /** Debug log accumulated during scraping. */
  debug?: string;
}
