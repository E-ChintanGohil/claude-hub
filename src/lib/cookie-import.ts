import { execSync } from "child_process";
import path from "path";
import fs from "fs";
import Database from "better-sqlite3";
import os from "os";

type CookieEntry = {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "Strict" | "Lax" | "None";
};

const BROWSER_PATHS: Record<string, string> = {
  chrome: path.join(os.homedir(), "Library/Application Support/Google/Chrome/Default/Cookies"),
  arc: path.join(os.homedir(), "Library/Application Support/Arc/User Data/Default/Cookies"),
  brave: path.join(os.homedir(), "Library/Application Support/BraveSoftware/Brave-Browser/Default/Cookies"),
  edge: path.join(os.homedir(), "Library/Application Support/Microsoft Edge/Default/Cookies"),
};

const KEYCHAIN_SERVICES: Record<string, string> = {
  chrome: "Chrome Safe Storage",
  arc: "Arc Safe Storage",
  brave: "Brave Safe Storage",
  edge: "Microsoft Edge Safe Storage",
};

/**
 * Get the encryption key from macOS Keychain for a Chromium browser.
 */
function getEncryptionKey(browser: string): Buffer | null {
  const service = KEYCHAIN_SERVICES[browser];
  if (!service) return null;

  try {
    const raw = execSync(
      `security find-generic-password -s "${service}" -w 2>/dev/null`,
      { encoding: "utf-8" }
    ).trim();

    if (!raw) return null;

    // Derive the key using PBKDF2 (Chromium uses 1003 iterations, "saltysalt", 16 byte key)
    const crypto = require("crypto");
    const key = crypto.pbkdf2Sync(raw, "saltysalt", 1003, 16, "sha1");
    return key;
  } catch {
    return null;
  }
}

/**
 * Decrypt a Chromium cookie value.
 * Chromium on macOS uses AES-128-CBC with a 16-byte IV of spaces.
 */
function decryptValue(encryptedValue: Buffer, key: Buffer): string {
  if (!encryptedValue || encryptedValue.length === 0) return "";

  // Check for v10 prefix (macOS Chromium)
  if (encryptedValue.slice(0, 3).toString() !== "v10") {
    // Not encrypted, return as-is
    return encryptedValue.toString("utf-8");
  }

  try {
    const crypto = require("crypto");
    const iv = Buffer.alloc(16, " "); // 16 spaces
    const data = encryptedValue.slice(3); // strip v10 prefix

    const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
    decipher.setAutoPadding(true);

    let decrypted = decipher.update(data);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    return decrypted.toString("utf-8");
  } catch {
    return "";
  }
}

/**
 * Convert Chromium epoch (microseconds since Jan 1, 1601) to Unix timestamp.
 */
function chromiumToUnix(chromiumTime: number): number {
  if (chromiumTime === 0) return -1; // session cookie
  // Chromium epoch offset: 11644473600 seconds between 1601-01-01 and 1970-01-01
  return Math.floor(chromiumTime / 1000000) - 11644473600;
}

/**
 * Detect which browsers are available.
 */
export function detectBrowsers(): string[] {
  return Object.entries(BROWSER_PATHS)
    .filter(([, p]) => fs.existsSync(p))
    .map(([name]) => name);
}

/**
 * Import cookies from a Chromium browser for a specific domain.
 * Copies the cookie DB to a temp location to avoid lock conflicts.
 */
export function importCookies(
  browser: string,
  domain: string
): CookieEntry[] {
  const dbPath = BROWSER_PATHS[browser];
  if (!dbPath || !fs.existsSync(dbPath)) {
    throw new Error(`Browser "${browser}" cookie DB not found at ${dbPath}`);
  }

  const key = getEncryptionKey(browser);
  if (!key) {
    throw new Error(`Could not get encryption key for ${browser} from Keychain`);
  }

  // Copy DB to temp to avoid locking issues
  const tmpPath = path.join(os.tmpdir(), `claude-hub-cookies-${browser}-${Date.now()}.db`);
  fs.copyFileSync(dbPath, tmpPath);

  // Also copy WAL/SHM if they exist
  if (fs.existsSync(dbPath + "-wal")) fs.copyFileSync(dbPath + "-wal", tmpPath + "-wal");
  if (fs.existsSync(dbPath + "-shm")) fs.copyFileSync(dbPath + "-shm", tmpPath + "-shm");

  try {
    const db = new Database(tmpPath, { readonly: true });

    // Match domain (including subdomains)
    const domainPattern = domain.startsWith(".") ? domain : `.${domain}`;
    const rows = db.prepare(`
      SELECT name, value, encrypted_value, host_key, path, expires_utc,
             is_httponly, is_secure, samesite
      FROM cookies
      WHERE host_key = ? OR host_key = ? OR host_key LIKE ?
    `).all(domain, domainPattern, `%${domain}`) as {
      name: string;
      value: string;
      encrypted_value: Buffer;
      host_key: string;
      path: string;
      expires_utc: number;
      is_httponly: number;
      is_secure: number;
      samesite: number;
    }[];

    db.close();

    const sameSiteMap: Record<number, "Strict" | "Lax" | "None"> = {
      0: "None",
      1: "Lax",
      2: "Strict",
    };

    return rows.map((row) => ({
      name: row.name,
      value: row.value || decryptValue(row.encrypted_value, key),
      domain: row.host_key,
      path: row.path,
      expires: chromiumToUnix(row.expires_utc),
      httpOnly: row.is_httponly === 1,
      secure: row.is_secure === 1,
      sameSite: sameSiteMap[row.samesite] || "None",
    }));
  } finally {
    // Cleanup temp files
    try { fs.unlinkSync(tmpPath); } catch {}
    try { fs.unlinkSync(tmpPath + "-wal"); } catch {}
    try { fs.unlinkSync(tmpPath + "-shm"); } catch {}
  }
}

/**
 * Format cookies for Playwright browser context injection.
 */
export function toPlaywrightCookies(cookies: CookieEntry[]) {
  return cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    expires: c.expires > 0 ? c.expires : undefined,
    httpOnly: c.httpOnly,
    secure: c.secure,
    sameSite: c.sameSite,
  }));
}
