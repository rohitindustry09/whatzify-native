import type { SecureStorage } from "./session";

/** What the Windows and Mac program gives these screens (see desktop/preload.js). A phone and a plain browser have none of it. */
export type DesktopBridge = {
  platform: string;
  storage: SecureStorage;
  onOpenChats: (open: () => void) => () => void;
};

export const desktop: DesktopBridge | null = (globalThis as { whatzifyDesktop?: DesktopBridge }).whatzifyDesktop ?? null;

/** The desktop program's own address. It passes the phone routes on to the Whatzify server and refuses everything else. */
export const DESKTOP_ORIGIN = "whatzify://app";

/** Our own sentence about this device, for the device it is shown on. Never use it on text that may hold a customer's words. */
export const deviceWords = (text: string, onComputer: boolean = desktop !== null): string =>
  onComputer ? text.replace(/\bphone\b/g, "computer") : text;

const WIDE_FROM = 900;
/** Room for the list and the chat side by side. Only in the desktop program: phones, tablets and the preview keep the phone's layout. */
export const isWide = (width: number, onComputer: boolean = desktop !== null): boolean => onComputer && width >= WIDE_FROM;

const ALERTS = "whatzify.alerts"; // desktop/main.js reads the same name

/** The Notifications switch on a computer. The program itself looks for customers who need you, so no push address is involved. */
export const createDesktopAlerts = (storage: SecureStorage) => ({
  isOn: async (): Promise<boolean> => (await storage.getItemAsync(ALERTS)) !== "off",
  set: (on: boolean): Promise<void> => storage.setItemAsync(ALERTS, on ? "on" : "off"),
});
