/** What the phone remembers once it is linked. It lives in the phone's secure storage (Keychain / Keystore), never in plain files. */
export type Session = { token: string; shop: string; deviceId: string; deviceName: string };

/** The three calls of expo-secure-store that we use, so tests can swap in memory. */
export type SecureStorage = {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

const KEY = "whatzify.session";
const TOKEN = /^wzm_[A-Za-z0-9_-]{43}$/;

const parse = (raw: string | null): Session | null => {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const { token, shop, deviceId, deviceName } = value as Record<string, unknown>;
    if (typeof token !== "string" || !TOKEN.test(token)) return null;
    if (typeof shop !== "string" || !shop || typeof deviceId !== "string" || !deviceId || typeof deviceName !== "string") return null;
    return { token, shop, deviceId, deviceName };
  } catch {
    return null;
  }
};

export function createSessionStore(storage: SecureStorage) {
  return {
    /** The saved session, or null when there is none or it cannot be trusted. Never throws. */
    async load(): Promise<Session | null> {
      try { return parse(await storage.getItemAsync(KEY)); } catch { return null; }
    },
    save: (session: Session) => storage.setItemAsync(KEY, JSON.stringify(session)),
    clear: () => storage.deleteItemAsync(KEY),
  };
}
