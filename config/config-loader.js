
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CENTRAL CONFIGURATION LOADER
 * FILE: config/config-loader.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Loads, validates, and provides centralized JosJis configuration.
 *
 * RESPONSIBILITIES:
 * 1. Load app-config.json.
 * 2. Load version.json.
 * 3. Validate configuration structure and compatibility.
 * 4. Remove documentation-only properties.
 * 5. Cache the latest valid configuration in memory.
 * 6. Provide a consistent configuration API for application modules.
 *
 * USAGE:
 * import {
 *   loadConfig,
 *   getConfig,
 *   getConfigVersion
 * } from "../../../config/config-loader.js";
 * ============================================================
 */

const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

const CONFIG_LOADER_VERSION = "1.0.0";

const CACHE_KEY = "josjis_central_config_v1";
const FETCH_TIMEOUT = 10000;

let currentConfig = null;
let currentVersion = null;
let loadingPromise = null;

/**
 * Remove documentation-only properties recursively.
 *
 * Properties beginning with "_" are excluded from
 * the application-facing configuration.
 */
function removeDocumentationProperties(value) {
    if (Array.isArray(value)) {
        return value.map(removeDocumentationProperties);
    }

    if (value !== null && typeof value === "object") {
        const result = {};

        for (const [key, item] of Object.entries(value)) {
            if (key.startsWith("_")) {
                continue;
            }

            result[key] = removeDocumentationProperties(item);
        }

        return result;
    }

    return value;
}

/**
 * Create an immutable configuration object.
 */
function deepFreeze(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Object.isFrozen(value)
    ) {
        return value;
    }

    Object.freeze(value);

    for (const item of Object.values(value)) {
        deepFreeze(item);
    }

    return value;
}

/**
 * Fetch and parse a JSON file with a timeout.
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
                `Failed to load ${url.pathname}: HTTP ${response.status}`
            );
        }

        return await response.json();

    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * Validate the central configuration.
 */
function validateConfig(config, version) {
    if (!config || typeof config !== "object") {
        throw new Error("Invalid application configuration.");
    }

    if (!version || typeof version !== "object") {
        throw new Error("Invalid configuration version.");
    }

    if (
        !config.app ||
        !config.network ||
        !config.contracts ||
        !config.tokens
    ) {
        throw new Error("Required configuration sections are missing.");
    }

    if (
        config.schemaVersion !== version.schemaVersion
    ) {
        throw new Error("Configuration schema version mismatch.");
    }

    if (
        !version.configVersion ||
        !version.minimumLoaderVersion
    ) {
        throw new Error("Configuration version metadata is incomplete.");
    }

    if (
        compareVersions(
            CONFIG_LOADER_VERSION,
            version.minimumLoaderVersion
        ) < 0
    ) {
        throw new Error(
            "This configuration requires a newer config loader."
        );
    }

    if (
        !Number.isInteger(config.network.chainId) ||
        config.network.chainId <= 0
    ) {
        throw new Error("Invalid network chain ID.");
    }

    if (
        !Array.isArray(config.rpc?.endpoints)
    ) {
        throw new Error("RPC endpoints configuration is invalid.");
    }

    return true;
}

/**
 * Compare semantic version strings.
 *
 * Returns:
 * -1 when version A is lower.
 *  0 when versions are equal.
 *  1 when version A is higher.
 */
function compareVersions(versionA, versionB) {
    const parse = (version) => {
        if (
            typeof version !== "string" ||
            !/^\d+\.\d+\.\d+$/.test(version)
        ) {
            throw new Error("Invalid semantic version.");
        }

        return version.split(".").map(Number);
    };

    const a = parse(versionA);
    const b = parse(versionB);

    for (let index = 0; index < 3; index++) {
        if (a[index] > b[index]) return 1;
        if (a[index] < b[index]) return -1;
    }

    return 0;
}

/**
 * Save the latest valid configuration locally.
 *
 * Local storage is optional. The loader continues
 * working if browser storage is unavailable.
 */
function saveLocalCache(config, version) {
    try {
        const cacheData = {
            config,
            version,
            savedAt: Date.now()
        };

        localStorage.setItem(
            CACHE_KEY,
            JSON.stringify(cacheData)
        );

    } catch (error) {
        console.warn(
            "[JosJis Config] Local cache unavailable:",
            error.message
        );
    }
}

/**
 * Load the last valid configuration from local storage.
 */
function loadLocalCache() {
    try {
        const cached = localStorage.getItem(CACHE_KEY);

        if (!cached) {
            return null;
        }

        const parsed = JSON.parse(cached);

        if (!parsed.config || !parsed.version) {
            return null;
        }

        validateConfig(parsed.config, parsed.version);

        return parsed;

    } catch (error) {
        console.warn(
            "[JosJis Config] Cached configuration unavailable:",
            error.message
        );

        return null;
    }
}

/**
 * Load configuration files from the server.
 *
 * If loading fails, the loader attempts to use
 * the last valid local configuration.
 */
export async function loadConfig(options = {}) {
    if (currentConfig && !options.forceRefresh) {
        return currentConfig;
    }

    if (loadingPromise && !options.forceRefresh) {
        return loadingPromise;
    }

    loadingPromise = (async () => {
        try {
            const [rawConfig, rawVersion] = await Promise.all([
                fetchJSON(CONFIG_URL),
                fetchJSON(VERSION_URL)
            ]);

            validateConfig(rawConfig, rawVersion);

            const cleanConfig = removeDocumentationProperties(
                rawConfig
            );

            currentConfig = deepFreeze(cleanConfig);
            currentVersion = deepFreeze({ ...rawVersion });

            saveLocalCache(currentConfig, currentVersion);

            console.info(
                `[JosJis Config] Loaded version ${currentVersion.configVersion}`
            );

            return currentConfig;

        } catch (error) {
            console.error(
                "[JosJis Config] Remote configuration failed:",
                error
            );

            const cached = loadLocalCache();

            if (cached) {
                currentConfig = deepFreeze(cached.config);
                currentVersion = deepFreeze(cached.version);

                console.warn(
                    "[JosJis Config] Using last valid local configuration."
                );

                return currentConfig;
            }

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
 * Call loadConfig() before using this function.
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
 */
export function getLoaderVersion() {
    return CONFIG_LOADER_VERSION;
}

/**
 * Return a configuration value using a dot-separated path.
 *
 * Example:
 * getConfigValue("network.chainId")
 */
export function getConfigValue(path, fallback = undefined) {
    const config = getConfig();

    if (typeof path !== "string" || !path.trim()) {
        return fallback;
    }

    const result = path
        .split(".")
        .reduce((value, key) => {
            if (
                value === null ||
                value === undefined ||
                !Object.prototype.hasOwnProperty.call(value, key)
            ) {
                return undefined;
            }

            return value[key];
        }, config);

    return result === undefined ? fallback : result;
}

/**
 * Clear the in-memory configuration.
 *
 * The next loadConfig() call will fetch fresh files.
 */
export function clearConfigMemory() {
    currentConfig = null;
    currentVersion = null;
    loadingPromise = null;
}

/**
 * Initialize the configuration automatically when
 * this module is imported.
 *
 * Importing modules can await this promise before
 * accessing the configuration.
 */
export const configReady = loadConfig();
