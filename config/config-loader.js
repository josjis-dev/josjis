
import { validateConfig } from "./config-validator.js";

import {
    removeDocumentationProperties,
    deepFreeze,
    getNestedValue,
    wait,
    isPlainObject
} from "./config-utils.js";

import {
    DEFAULT_LOADER_VERSION
} from "./validators/version-validator.js";

const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

const CONFIG_LOADER_VERSION = DEFAULT_LOADER_VERSION;

const CACHE_KEY = "josjis_central_config_v1";
const CACHE_FORMAT_VERSION = 1;

const FETCH_TIMEOUT = 10000;
const FETCH_RETRY_ATTEMPTS = 2;
const FETCH_RETRY_DELAY = 1000;

const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000;

let currentConfig = null;
let currentVersion = null;

let loadingPromise = null;
let forceRefreshPromise = null;

// ============================================================
// ERROR HANDLING
// ============================================================

function createErrorMessage(error) {
    if (
        error instanceof Error &&
        typeof error.message === "string" &&
        error.message.trim()
    ) {
        return error.message;
    }

    return "Unknown configuration loading error.";
}

// ============================================================
// REMOTE JSON FETCH
// ============================================================

async function fetchJSON(url) {
    const controller = new AbortController();

    const timeoutId = setTimeout(
        () => controller.abort(),
        FETCH_TIMEOUT
    );

    try {
        const response = await fetch(url, {
            method: "GET",
            cache: "no-cache",
            headers: {
                Accept: "application/json"
            },
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status} while loading ${url.pathname}.`
            );
        }

        const data = await response.json();

        if (!isPlainObject(data)) {
            throw new Error(
                `Invalid JSON object returned by ${url.pathname}.`
            );
        }

        return data;

    } catch (error) {
        if (error?.name === "AbortError") {
            throw new Error(
                `Request timeout while loading ${url.pathname}.`
            );
        }

        throw error;

    } finally {
        clearTimeout(timeoutId);
    }
}

// ============================================================
// FETCH AND VALIDATE REMOTE CONFIGURATION
// ============================================================

async function fetchRemoteConfiguration() {
    let lastError = null;

    for (
        let attempt = 0;
        attempt <= FETCH_RETRY_ATTEMPTS;
        attempt++
    ) {
        try {
            const [rawConfig, rawVersion] = await Promise.all([
                fetchJSON(CONFIG_URL),
                fetchJSON(VERSION_URL)
            ]);

            validateConfig(
                rawConfig,
                rawVersion,
                {
                    loaderVersion: CONFIG_LOADER_VERSION
                }
            );

            return {
                rawConfig,
                rawVersion
            };

        } catch (error) {
            lastError = error;

            console.warn(
                `[josjis config] Fetch attempt ${attempt + 1} failed:`,
                createErrorMessage(error)
            );

            if (attempt < FETCH_RETRY_ATTEMPTS) {
                await wait(
                    FETCH_RETRY_DELAY * (attempt + 1)
                );
            }
        }
    }

    throw lastError || new Error(
        "Remote configuration fetch failed."
    );
}

// ============================================================
// LOCAL CACHE
// ============================================================

function saveLocalCache(rawConfig, rawVersion) {
    try {
        if (typeof localStorage === "undefined") {
            return false;
        }

        const cacheData = {
            formatVersion: CACHE_FORMAT_VERSION,
            config: rawConfig,
            version: rawVersion,
            savedAt: Date.now()
        };

        localStorage.setItem(
            CACHE_KEY,
            JSON.stringify(cacheData)
        );

        return true;

    } catch (error) {
        console.warn(
            "[josjis config] Local cache unavailable:",
            createErrorMessage(error)
        );

        return false;
    }
}

function loadLocalCache() {
    try {
        if (typeof localStorage === "undefined") {
            return null;
        }

        const cached = localStorage.getItem(CACHE_KEY);

        if (!cached) {
            return null;
        }

        const parsed = JSON.parse(cached);

        if (
            !isPlainObject(parsed) ||
            parsed.formatVersion !== CACHE_FORMAT_VERSION ||
            !isPlainObject(parsed.config) ||
            !isPlainObject(parsed.version) ||
            !Number.isSafeInteger(parsed.savedAt) ||
            parsed.savedAt <= 0 ||
            parsed.savedAt > Date.now()
        ) {
            throw new Error(
                "Invalid local configuration cache format."
            );
        }

        if (
            Date.now() - parsed.savedAt > MAX_CACHE_AGE
        ) {
            throw new Error(
                "Local configuration cache has expired."
            );
        }

        validateConfig(
            parsed.config,
            parsed.version,
            {
                loaderVersion: CONFIG_LOADER_VERSION
            }
        );

        return parsed;

    } catch (error) {
        console.warn(
            "[josjis config] Cached configuration rejected:",
            createErrorMessage(error)
        );

        return null;
    }
}

// ============================================================
// ACTIVATE CONFIGURATION
// ============================================================

function activateConfiguration(rawConfig, rawVersion) {
    const cleanConfig = removeDocumentationProperties(
        rawConfig
    );

    const cleanVersion = removeDocumentationProperties(
        rawVersion
    );

    currentConfig = deepFreeze(cleanConfig);
    currentVersion = deepFreeze(cleanVersion);
}

// ============================================================
// LOADER OPTIONS
// ============================================================

function validateLoaderOptions(options) {
    if (!isPlainObject(options)) {
        throw new Error(
            "Invalid configuration loader options."
        );
    }

    for (const key of Object.keys(options)) {
        if (key !== "forceRefresh") {
            throw new Error(
                `Unknown configuration loader option: ${key}.`
            );
        }
    }

    if (
        options.forceRefresh !== undefined &&
        typeof options.forceRefresh !== "boolean"
    ) {
        throw new Error(
            "forceRefresh must be a boolean."
        );
    }

    return true;
}

// ============================================================
// REMOTE CONFIGURATION LOADING
// ============================================================

function startLoading({ forceRefresh = false } = {}) {
    if (loadingPromise) {
        return loadingPromise;
    }

    loadingPromise = (async () => {
        try {
            const remote = await fetchRemoteConfiguration();

            activateConfiguration(
                remote.rawConfig,
                remote.rawVersion
            );

            saveLocalCache(
                remote.rawConfig,
                remote.rawVersion
            );

            if (forceRefresh) {
                console.info(
                    `[josjis config] Force refresh succeeded. Active version: ${currentVersion.configVersion}.`
                );
            } else {
                console.info(
                    `[josjis config] Loaded version ${currentVersion.configVersion}.`
                );
            }

            return currentConfig;

        } catch (error) {
            const errorMessage = createErrorMessage(error);

            if (forceRefresh) {
                console.error(
                    "[josjis config] Force refresh failed:",
                    errorMessage
                );

                if (currentConfig && currentVersion) {
                    console.warn(
                        `[josjis config] Previous version ${currentVersion.configVersion} remains active.`
                    );
                } else {
                    console.error(
                        "[josjis config] No active configuration is available."
                    );
                }

                throw new Error(
                    `Configuration force refresh failed: ${errorMessage}`
                );
            }

            console.error(
                "[josjis config] Remote configuration failed:",
                errorMessage
            );

            if (currentConfig && currentVersion) {
                console.warn(
                    "[josjis config] Keeping the previously active configuration."
                );

                return currentConfig;
            }

            const cached = loadLocalCache();

            if (cached) {
                activateConfiguration(
                    cached.config,
                    cached.version
                );

                console.warn(
                    "[josjis config] Using validated local fallback configuration."
                );

                return currentConfig;
            }

            currentConfig = null;
            currentVersion = null;

            throw new Error(
                `Unable to initialize josjis configuration: ${errorMessage}`
            );

        } finally {
            loadingPromise = null;
        }
    })();

    return loadingPromise;
}

// ============================================================
// PUBLIC CONFIGURATION LOADER
// ============================================================

export async function loadConfig(options = {}) {
    validateLoaderOptions(options);

    const forceRefresh = options.forceRefresh === true;

    if (!forceRefresh) {
        if (currentConfig) {
            return currentConfig;
        }

        if (loadingPromise) {
            return loadingPromise;
        }

        if (forceRefreshPromise) {
            return forceRefreshPromise;
        }

        return startLoading();
    }

    if (forceRefreshPromise) {
        return forceRefreshPromise;
    }

    const refreshOperation = (async () => {
        if (loadingPromise) {
            await loadingPromise.catch(() => null);
        }

        return startLoading({
            forceRefresh: true
        });
    })();

    forceRefreshPromise = refreshOperation;

    try {
        return await refreshOperation;

    } finally {
        if (forceRefreshPromise === refreshOperation) {
            forceRefreshPromise = null;
        }
    }
}

// ============================================================
// PUBLIC CONFIGURATION ACCESS
// ============================================================

export function getConfig() {
    if (!currentConfig) {
        throw new Error(
            "Configuration is not loaded. Call loadConfig() first."
        );
    }

    return currentConfig;
}

export function getConfigVersion() {
    if (!currentVersion) {
        throw new Error(
            "Configuration version is not loaded. Call loadConfig() first."
        );
    }

    return currentVersion;
}

export function getLoaderVersion() {
    return CONFIG_LOADER_VERSION;
}

export function getConfigValue(path, fallback = undefined) {
    return getNestedValue(
        getConfig(),
        path,
        fallback
    );
}

// ============================================================
// CACHE MANAGEMENT
// ============================================================

export function clearConfigMemory() {
    if (loadingPromise || forceRefreshPromise) {
        throw new Error(
            "Cannot clear configuration while loading is in progress."
        );
    }

    currentConfig = null;
    currentVersion = null;
}

export function clearConfigCache() {
    try {
        if (typeof localStorage === "undefined") {
            return false;
        }

        localStorage.removeItem(CACHE_KEY);

        return true;

    } catch (error) {
        console.warn(
            "[josjis config] Unable to clear local cache:",
            createErrorMessage(error)
        );

        return false;
    }
}

// ============================================================
// CACHE-FIRST INITIALIZATION
// ============================================================

async function initializeConfiguration() {
    const cached = loadLocalCache();

    if (cached) {
        activateConfiguration(
            cached.config,
            cached.version
        );

        console.info(
            `[josjis config] Using cached version ${currentVersion.configVersion}.`
        );

        const refreshPromise = startLoading();

        refreshPromise.catch(error => {
            console.warn(
                "[josjis config] Background refresh failed:",
                createErrorMessage(error)
            );
        });

        return currentConfig;
    }

    return startLoading();
}

// ============================================================
// PUBLIC INITIALIZATION PROMISE
// ============================================================

export const configReady = initializeConfiguration();

export default {
    loadConfig,
    getConfig,
    getConfigVersion,
    getLoaderVersion,
    getConfigValue,
    clearConfigMemory,
    clearConfigCache,
    configReady
};
