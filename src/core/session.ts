/**
 * Bank session store — cookies, tokens, intermediate IDs.
 *
 * Abstracted because some consumers will want to persist the session (disk,
 * redis) to avoid re-logging in on every call. The default implementation
 * lives in memory and is discarded when the process exits.
 */
export interface SessionStore {
  get(key: string): string | undefined;
  set(key: string, value: string, opts?: { expiresAt?: Date }): void;
  delete(key: string): void;
  clear(): void;
  /** Serializable snapshot — useful to persist across processes. */
  serialize(): SerializedSession;
  /** Restore a previous snapshot. Clears current state before loading. */
  hydrate(data: SerializedSession): void;
}

export interface SerializedSession {
  entries: Array<{ key: string; value: string; expiresAt?: string }>;
}

export class InMemorySessionStore implements SessionStore {
  private store = new Map<string, { value: string; expiresAt?: number }>();

  get(key: string): string | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: string, opts?: { expiresAt?: Date }): void {
    this.store.set(key, {
      value,
      expiresAt: opts?.expiresAt?.getTime(),
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  serialize(): SerializedSession {
    return {
      entries: Array.from(this.store.entries()).map(([key, { value, expiresAt }]) => ({
        key,
        value,
        expiresAt: expiresAt !== undefined ? new Date(expiresAt).toISOString() : undefined,
      })),
    };
  }

  hydrate(data: SerializedSession): void {
    this.store.clear();
    for (const e of data.entries) {
      this.store.set(e.key, {
        value: e.value,
        expiresAt: e.expiresAt ? new Date(e.expiresAt).getTime() : undefined,
      });
    }
  }
}
