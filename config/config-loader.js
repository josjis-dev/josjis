/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: CONFIGURATION LOADER
 * FILE: config/config-loader.js
 * ============================================================
 *
 * PURPOSE:
 * Loads, validates, caches, and activates centralized
 * application configuration.
 *
 * ============================================================
 */

import { validateConfig } from "./config-validator.js";

import {
    removeDocumentationProperties,
    deepFreeze,
    getNestedValue,
    wait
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

/**
 * Fetch JSON with timeout protection.
 *
 * @param {URL} url
 * @returns {Promise<Object>}
 */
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

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {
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

/**
 * Fetch and validate remote configuration.
 *
 * @returns {Promise<Object>}
 */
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
        "Configuration fetch failed."
    );
}

/**
 * Save validated configuration to local storage.
 *
 * @param {Object} rawConfig
 * @param {Object} rawVersion
 * @returns {boolean}
 */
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

/**
 * Load and validate local configuration cache.
 *
 * @returns {Object|null}
 */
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
            !parsed ||
            typeof parsed !== "object" ||
            Array.isArray(parsed) ||
            parsed.formatVersion !== CACHE_FORMAT_VERSION ||
            !parsed.config ||
            !parsed.version ||
            !Number.isSafeInteger(parsed.savedAt) ||
            parsed.savedAt <= 0 ||
            parsed.savedAt > Date.now()
        ) {
            throw new Error(
                "Invalid local cache format."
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

/**
 * Activate validated configuration.
 *
 * @param {Object} rawConfig
 * @param {Object} rawVersion
 */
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

/**
 * Validate loader options.
 *
 * @param {Object} options
 * @returns {boolean}
 */
function validateLoaderOptions(options) {
    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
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

/**
 * Start a configuration loading operation.
 *
 * @returns {Promise<Object>}
 */
function startLoading() {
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

            console.info(
                `[josjis config] Loaded version ${currentVersion.configVersion}.`
            );

            return currentConfig;

        } catch (error) {
            const errorMessage = createErrorMessage(error);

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

/**
 * Load centralized configuration.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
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

        return startLoading();
    }

    if (forceRefreshPromise) {
        return forceRefreshPromise;
    }

    const refreshOperation = (async () => {
        if (loadingPromise) {
            await loadingPromise.catch(() => null);
        }

        return startLoading();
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

/**
 * Get active configuration.
 *
 * @returns {Object}
 */
export function getConfig() {
    if (!currentConfig) {
        throw new Error(
            "Configuration is not loaded. Call loadConfig() first."
        );
    }

    return currentConfig;
}

/**
 * Get active configuration version.
 *
 * @returns {Object}
 */
export function getConfigVersion() {
    if (!currentVersion) {
        throw new Error(
            "Configuration version is not loaded. Call loadConfig() first."
        );
    }

    return currentVersion;
}

/**
 * Get installed loader version.
 *
 * @returns {string}
 */
export function getLoaderVersion() {
    return CONFIG_LOADER_VERSION;
}

/**
 * Get a configuration value by path.
 *
 * @param {string} path
 * @param {*} fallback
 * @returns {*}
 */
export function getConfigValue(path, fallback = undefined) {
    return getNestedValue(
        getConfig(),
        path,
        fallback
    );
}

/**
 * Clear in-memory configuration.
 */
export function clearConfigMemory() {
    if (loadingPromise || forceRefreshPromise) {
        throw new Error(
            "Cannot clear configuration while loading is in progress."
        );
    }

    currentConfig = null;
    currentVersion = null;
}

/**
 * Clear local configuration cache.
 *
 * @returns {boolean}
 */
export function clearConfigCache() {
    try {
        if (typeof localStorage !== "undefined") {
            localStorage.removeItem(CACHE_KEY);
        }

        return true;

    } catch (error) {
        console.warn(
            "[josjis config] Unable to clear local cache:",
            createErrorMessage(error)
        );

        return false;
    }
}

/**
 * Initialize configuration on module import.
 */
export const configReady = loadConfig();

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
