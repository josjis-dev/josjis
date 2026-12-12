
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CENTRAL CONFIGURATION LOADER
 * FILE: config/config-loader.js
 * NETWORK: Polygon Mainnet
 * VERSION: 1.1.1
 * ============================================================
 *
 * PURPOSE:
 * Loads, validates, and provides centralized JosJis configuration.
 *
 * RESPONSIBILITIES:
 * 1. Load app-config.json and version.json.
 * 2. Validate core configuration compatibility.
 * 3. Remove documentation-only properties.
 * 4. Cache valid configuration for a maximum of 24 hours.
 * 5. Protect configuration loading against concurrent requests.
 * 6. Provide an immutable configuration API.
 *
 * COMPATIBILITY:
 * Preserves the public exports and the core validation behavior
 * of loader version 1.0.0. Optional module settings are not
 * subjected to strict validation during global initialization.
 * ============================================================
 */

const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

const CONFIG_LOADER_VERSION = "1.1.1";

const CACHE_KEY = "josjis_central_config_v1";
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT = 10000;
const MAX_FUTURE_CACHE_SKEW = 5 * 60 * 1000;

let currentConfig = null;
let currentVersion = null;
let loadingPromise = null;
let loadSequence = 0;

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
 * Validate only the core configuration required by the
 * application-wide initialization process.
 *
 * Module-specific settings remain available to their own
 * modules without introducing new global startup failures.
 */
function validateConfig(config, version) {
    if (
        !config ||
        typeof config !== "object" ||
        Array.isArray(config)
    ) {
        throw new Error("Invalid application configuration.");
    }

    if (
        !version ||
        typeof version !== "object" ||
        Array.isArray(version)
    ) {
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
        !Number.isInteger(config.schemaVersion) ||
        config.schemaVersion !== version.schemaVersion
    ) {
        throw new Error("Configuration schema version mismatch.");
    }

    if (
        typeof config.configVersion !== "string" ||
        config.configVersion !== version.configVersion
    ) {
        throw new Error("Configuration version mismatch.");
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

    } catch (error) {
        if (error?.name === "AbortError") {
            throw new Error(
                `Configuration request timed out: ${url.pathname}`
            );
        }

        throw error;

    } finally {
        clearTimeout(timeoutId);
    }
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
 *
 * Expired or invalid cache entries are rejected.
 */
function loadLocalCache() {
    try {
        const cached = localStorage.getItem(CACHE_KEY);

        if (!cached) {
            return null;
        }

        const parsed = JSON.parse(cached);

        if (
            !parsed ||
            !parsed.config ||
            !parsed.version
        ) {
            return null;
        }

        if (Number.isFinite(parsed.savedAt)) {
            const cacheAge = Date.now() - parsed.savedAt;

            if (
                cacheAge < -MAX_FUTURE_CACHE_SKEW ||
                cacheAge > CACHE_MAX_AGE
            ) {
                console.warn(
                    "[JosJis Config] Cached configuration has expired."
                );

                return null;
            }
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
 * Remote configuration has priority.
 * A valid local cache is used only when remote loading fails.
 *
 * Concurrent requests are deduplicated.
 * Force refresh starts a new loading sequence.
 */
export async function loadConfig(options = {}) {
    const forceRefresh = options?.forceRefresh === true;

    if (currentConfig && !forceRefresh) {
        return currentConfig;
    }

    if (loadingPromise && !forceRefresh) {
        return loadingPromise;
    }

    const requestId = ++loadSequence;

    const requestPromise = (async () => {
        try {
            const [rawConfig, rawVersion] = await Promise.all([
                fetchJSON(CONFIG_URL),
                fetchJSON(VERSION_URL)
            ]);

            validateConfig(rawConfig, rawVersion);

            const cleanConfig = removeDocumentationProperties(
                rawConfig
            );

            const cleanVersion = removeDocumentationProperties(
                rawVersion
            );

            const frozenConfig = deepFreeze(cleanConfig);
            const frozenVersion = deepFreeze(cleanVersion);

            if (requestId !== loadSequence) {
                throw new Error(
                    "Configuration loading was superseded by a newer request."
                );
            }

            currentConfig = frozenConfig;
            currentVersion = frozenVersion;

            saveLocalCache(currentConfig, currentVersion);

            console.info(
                `[JosJis Config] Loaded version ${currentVersion.configVersion}`
            );

            return currentConfig;

        } catch (error) {
            if (requestId !== loadSequence) {
                throw error;
            }

            console.error(
                "[JosJis Config] Remote configuration failed:",
                error
            );

            if (currentConfig && currentVersion) {
                console.warn(
                    "[JosJis Config] Keeping the previous valid in-memory configuration."
                );

                return currentConfig;
            }

            const cached = loadLocalCache();

            if (cached) {
                currentConfig = deepFreeze(
                    removeDocumentationProperties(cached.config)
                );

                currentVersion = deepFreeze(
                    removeDocumentationProperties(cached.version)
                );

                console.warn(
                    "[JosJis Config] Using last valid local configuration."
                );

                return currentConfig;
            }

            throw new Error(
                `Unable to initialize JosJis configuration: ${error.message}`
            );

        } finally {
            if (requestId === loadSequence) {
                loadingPromise = null;
            }
        }
    })();

    loadingPromise = requestPromise;

    return requestPromise;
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
 * Clear the in-memory configuration and invalidate
 * any currently running loading operation.
 *
 * The next loadConfig() call will fetch fresh files.
 */
export function clearConfigMemory() {
    loadSequence++;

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
