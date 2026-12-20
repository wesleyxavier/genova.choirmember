/**
 * Runtime configuration read from `GET /config.json` when the app starts.
 * The bundle never embeds the API URL, so changing the server `.env` is enough.
 */
export interface RuntimeConfig {
  /** Base URL of the API. Empty means the same origin as the page. */
  apiBaseUrl: string;
  defaultCoralSlug: string;
}

export const RUNTIME_CONFIG_PATH = "/config.json";
export const RUNTIME_CONFIG_TIMEOUT_MS = 3000;
export const DEFAULT_CORAL_SLUG = "ipb-jardim-alvorada";

const SAME_ORIGIN_CONFIG: RuntimeConfig = { apiBaseUrl: "", defaultCoralSlug: DEFAULT_CORAL_SLUG };

let currentConfig: RuntimeConfig = { ...SAME_ORIGIN_CONFIG };

export function normalizeApiBaseUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\/+$/, "");
}

function parseRuntimeConfig(payload: unknown): RuntimeConfig {
  const data = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const slug = typeof data.defaultCoralSlug === "string" ? data.defaultCoralSlug.trim() : "";
  return {
    apiBaseUrl: normalizeApiBaseUrl(data.apiBaseUrl),
    defaultCoralSlug: slug || DEFAULT_CORAL_SLUG,
  };
}

export function getRuntimeConfig(): RuntimeConfig {
  return currentConfig;
}

export function setRuntimeConfig(config: RuntimeConfig): void {
  currentConfig = { ...config, apiBaseUrl: normalizeApiBaseUrl(config.apiBaseUrl) };
}

export function resetRuntimeConfig(): void {
  currentConfig = { ...SAME_ORIGIN_CONFIG };
}

/**
 * Loads `/config.json`. Any failure falls back to the same origin and logs a warning,
 * so the app still opens.
 */
export async function loadRuntimeConfig(
  fetchFn: typeof fetch = (...args) => globalThis.fetch(...args),
  warn: (message: string) => void = (message) => console.warn(message),
  timeoutMs: number = RUNTIME_CONFIG_TIMEOUT_MS
): Promise<RuntimeConfig> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
  try {
    const response = await fetchFn(RUNTIME_CONFIG_PATH, { cache: "no-store", signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    setRuntimeConfig(parseRuntimeConfig(await response.json()));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    warn(`Could not load ${RUNTIME_CONFIG_PATH} (${reason}). Using the same origin for the API.`);
    resetRuntimeConfig();
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
  return getRuntimeConfig();
}

/** Builds the URL of an API path. A path that already has a scheme is kept as is. */
export function resolveApiUrl(path: string, baseUrl: string = currentConfig.apiBaseUrl): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  return `${baseUrl}${path}`;
}
