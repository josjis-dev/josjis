
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CENTRAL CONFIGURATION LOADER
 * FILE: config/config-loader.js
 * ============================================================
 *
 * PURPOSE:
 * Loads, validates, caches, and provides centralized
 * JosJis configuration.
 *
 * RESPONSIBILITIES:
 * - Load app-config.json and version.json.
 * - Delegate validation to config-validator.js.
 * - Use shared utilities from config-utils.js.
 * - Retry failed configuration requests.
 * - Cache the latest valid configuration.
 * - Recover from temporary network failures.
 * - Preserve the active configuration during refresh failures.
 * - Provide a consistent configuration API.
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

/**
 * Configuration file locations.
 */
const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

/**
 * Loader compatibility.
 */
const CONFIG_LOADER_VERSION = "1.1.0";

/**
 * Local cache settings.
 */
const CACHE_KEY = "josjis_central_config_v1";
const CACHE_FORMAT_VERSION = 1;

/**
 * Network request settings.
 */
const FETCH_TIMEOUT = 10000;
const FETCH_RETRY_ATTEMPTS = 2;
const FETCH_RETRY_DELAY = 1000;

/**
 * Maximum local cache age.
 */
const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Active configuration state.
 */
let currentConfig = null;
let currentVersion = null;
let loadingPromise = null;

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

        return await response.json();

    } catch (error) {
        if (error.name === "AbortError") {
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
 * Fetch and validate both configuration files.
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
                `[JosJis Config] Fetch attempt ${attempt + 1} failed:`,
                error.message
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
 * Save the latest validated configuration.
 *
 * Raw configuration is retained so validation can be
 * repeated during cache recovery.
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
            "[JosJis Config] Local cache unavailable:",
            error.message
        );

        return false;
    }
}

/**
 * Load and validate the last saved configuration.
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
            parsed.formatVersion !== CACHE_FORMAT_VERSION ||
            !parsed.config ||
            !parsed.version ||
            !Number.isFinite(parsed.savedAt) ||
            parsed.savedAt > Date.now()
        ) {
            throw new Error(
                "Invalid local cache format."
            );
        }

        if (
            Date.now() - parsed.savedAt >
            MAX_CACHE_AGE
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
            "[JosJis Config] Cached configuration rejected:",
            error.message
        );

        return null;
    }
}

/**
 * Activate a validated configuration.
 *
 * Documentation-only properties are removed before
 * configuration objects become immutable.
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
 * Load centralized JosJis configuration.
 *
 * Options:
 * - forceRefresh: Fetch configuration again.
 *
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function loadConfig(options = {}) {
    if (
        currentConfig &&
        !options.forceRefresh
    ) {
        return currentConfig;
    }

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
                `[JosJis Config] Loaded version ${currentVersion.configVersion}.`
            );

            return currentConfig;

        } catch (error) {
            console.error(
                "[JosJis Config] Remote configuration failed:",
                error.message
            );

            if (currentConfig && currentVersion) {
                console.warn(
                    "[JosJis Config] Keeping the previously active configuration."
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
                    "[JosJis Config] Using validated local fallback configuration."
                );

                return currentConfig;
            }

            currentConfig = null;
            currentVersion = null;

            throw new Error(
                `Unable to initialize JosJis configuration: ${error.message}`
            );

        } finally {
            loadingPromise = null;
        }
    })();

    return loadingPromise;
}

/**
 * Return the currently loaded configuration.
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
 * Return configuration version metadata.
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
 * Return the installed loader version.
 *
 * @returns {string}
 */
export function getLoaderVersion() {
    return CONFIG_LOADER_VERSION;
}

/**
 * Return a configuration value using a dot-separated path.
 *
 * @param {string} path
 * @param {*} fallback
 * @returns {*}
 */
export function getConfigValue(
    path,
    fallback = undefined
) {
    const config = getConfig();

    return getNestedValue(
        config,
        path,
        fallback
    );
}

/**
 * Clear in-memory configuration.
 *
 * An active loading operation is not interrupted.
 */
export function clearConfigMemory() {
    currentConfig = null;
    currentVersion = null;
}

/**
 * Clear the saved local configuration cache.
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
            "[JosJis Config] Unable to clear local cache:",
            error.message
        );

        return false;
    }
}

/**
 * Initialize configuration when this module is imported.
 */
export const configReady = loadConfig();
