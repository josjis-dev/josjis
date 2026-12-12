
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CENTRAL CONFIGURATION LOADER
 * FILE: config/config-loader.js
 * NETWORK: Polygon Mainnet
 * VERSION: 1.1.0
 * ============================================================
 *
 * PURPOSE:
 * Loads, validates, and provides centralized JosJis configuration.
 *
 * RESPONSIBILITIES:
 * 1. Load app-config.json and version.json.
 * 2. Validate configuration structure and compatibility.
 * 3. Validate network, RPC, token, contract, and application settings.
 * 4. Remove documentation-only properties.
 * 5. Cache valid configuration for a maximum of 24 hours.
 * 6. Protect configuration loading against race conditions.
 * 7. Provide an immutable configuration API.
 *
 * COMPATIBILITY:
 * Preserves the existing public exports and API.
 * ============================================================
 */

const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

const CONFIG_LOADER_VERSION = "1.1.0";

const CACHE_KEY = "josjis_central_config_v2";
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
 * Validate an EVM address format.
 */
function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address)
    );
}

/**
 * Validate a non-zero EVM address.
 */
function isValidContractAddress(address) {
    return (
        isValidAddress(address) &&
        !/^0x0{40}$/i.test(address)
    );
}

/**
 * Validate an HTTPS URL.
 */
function isValidHttpsUrl(value) {
    if (typeof value !== "string" || !value.trim()) {
        return false;
    }

    try {
        const url = new URL(value);
        return url.protocol === "https:";
    } catch {
        return false;
    }
}

/**
 * Validate a positive integer.
 */
function isPositiveInteger(value) {
    return Number.isSafeInteger(value) && value > 0;
}

/**
 * Validate a non-negative integer.
 */
function isNonNegativeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Validate the central configuration.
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
        !config.tokens ||
        !config.rpc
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

    compareVersions(
        config.configVersion,
        config.configVersion
    );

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

    validateApplication(config);
    validateNetwork(config);
    validateRPC(config);
    validateContracts(config);
    validateTokens(config);
    validateStaking(config);
    validateLiquidity(config);
    validateDependencies(config);
    validateAppKit(config);

    return true;
}

/**
 * Validate general application settings.
 */
function validateApplication(config) {
    const app = config.app;

    if (
        typeof app.name !== "string" ||
        !app.name.trim()
    ) {
        throw new Error("Invalid application name.");
    }

    if (
        !isPositiveInteger(app.defaultChainId) ||
        app.defaultChainId !== config.network.chainId
    ) {
        throw new Error("Application default chain ID mismatch.");
    }

    if (!isValidHttpsUrl(app.websiteUrl)) {
        throw new Error("Invalid application website URL.");
    }
}

/**
 * Validate Polygon network settings.
 */
function validateNetwork(config) {
    const network = config.network;

    if (
        !isPositiveInteger(network.chainId)
    ) {
        throw new Error("Invalid network chain ID.");
    }

    if (
        network.chainHex &&
        network.chainHex.toLowerCase() !==
            `0x${network.chainId.toString(16)}`
    ) {
        throw new Error("Network hexadecimal chain ID mismatch.");
    }

    if (
        !network.nativeCurrency ||
        !Number.isInteger(network.nativeCurrency.decimals) ||
        network.nativeCurrency.decimals < 0 ||
        network.nativeCurrency.decimals > 255
    ) {
        throw new Error("Invalid native currency configuration.");
    }

    if (
        !network.explorer ||
        !isValidHttpsUrl(network.explorer.baseUrl) ||
        !isValidHttpsUrl(network.explorer.addressUrl) ||
        !isValidHttpsUrl(network.explorer.tokenUrl) ||
        !isValidHttpsUrl(network.explorer.transactionUrl)
    ) {
        throw new Error("Invalid blockchain explorer configuration.");
    }
}

/**
 * Validate RPC endpoints and connection settings.
 */
function validateRPC(config) {
    const rpc = config.rpc;

    if (
        !isPositiveInteger(rpc.timeout) ||
        rpc.timeout < 1000 ||
        rpc.timeout > 60000
    ) {
        throw new Error("Invalid RPC timeout configuration.");
    }

    if (
        !Array.isArray(rpc.endpoints) ||
        rpc.endpoints.length === 0
    ) {
        throw new Error("RPC endpoints configuration is invalid.");
    }

    const enabledEndpoints = rpc.endpoints.filter(
        (endpoint) => endpoint?.enabled === true
    );

    if (enabledEndpoints.length === 0) {
        throw new Error("No enabled RPC endpoint is available.");
    }

    const endpointNames = new Set();

    for (const endpoint of rpc.endpoints) {
        if (
            !endpoint ||
            typeof endpoint.name !== "string" ||
            !endpoint.name.trim()
        ) {
            throw new Error("Invalid RPC endpoint name.");
        }

        if (!isValidHttpsUrl(endpoint.url)) {
            throw new Error(
                `Invalid HTTPS URL for RPC endpoint: ${endpoint.name}`
            );
        }

        if (typeof endpoint.enabled !== "boolean") {
            throw new Error(
                `Invalid enabled setting for RPC endpoint: ${endpoint.name}`
            );
        }

        const normalizedName = endpoint.name.toLowerCase();

        if (endpointNames.has(normalizedName)) {
            throw new Error(
                `Duplicate RPC endpoint name: ${endpoint.name}`
            );
        }

        endpointNames.add(normalizedName);
    }
}

/**
 * Validate configured contract addresses.
 */
function validateContracts(config) {
    const contracts = config.contracts;

    for (const [name, address] of Object.entries(contracts)) {
        if (address === null) {
            continue;
        }

        if (!isValidContractAddress(address)) {
            throw new Error(
                `Invalid contract address: ${name}`
            );
        }
    }

    if (
        contracts.JJS_TOKEN &&
        config.tokens.JJS?.address &&
        contracts.JJS_TOKEN.toLowerCase() !==
            config.tokens.JJS.address.toLowerCase()
    ) {
        throw new Error("JJS contract address mismatch.");
    }

    if (
        contracts.JJS_STAKING &&
        config.staking?.contractAddress &&
        contracts.JJS_STAKING.toLowerCase() !==
            config.staking.contractAddress.toLowerCase()
    ) {
        throw new Error("Staking contract address mismatch.");
    }
}

/**
 * Validate token metadata.
 */
function validateTokens(config) {
    const tokens = config.tokens;

    if (
        !tokens ||
        typeof tokens !== "object" ||
        Object.keys(tokens).length === 0
    ) {
        throw new Error("Token configuration is empty.");
    }

    for (const [key, token] of Object.entries(tokens)) {
        if (
            !token ||
            typeof token !== "object" ||
            typeof token.name !== "string" ||
            typeof token.symbol !== "string"
        ) {
            throw new Error(`Invalid token metadata: ${key}`);
        }

        if (
            !Number.isInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(`Invalid token decimals: ${key}`);
        }

        if (token.standard === "ERC20") {
            if (!isValidContractAddress(token.address)) {
                throw new Error(
                    `Invalid ERC20 token address: ${key}`
                );
            }
        } else if (token.standard === "NATIVE") {
            if (token.address !== null) {
                throw new Error(
                    `Native token address must be null: ${key}`
                );
            }
        } else {
            throw new Error(
                `Unsupported token standard: ${key}`
            );
        }
    }
}

/**
 * Validate staking application settings.
 */
function validateStaking(config) {
    if (!config.staking) {
        return;
    }

    const staking = config.staking;

    if (
        staking.contractAddress &&
        !isValidContractAddress(staking.contractAddress)
    ) {
        throw new Error("Invalid staking contract address.");
    }

    if (
        !isNonNegativeInteger(staking.deploymentBlock) ||
        !isPositiveInteger(staking.autoRefresh) ||
        !isPositiveInteger(staking.logChunkSize)
    ) {
        throw new Error("Invalid staking configuration.");
    }

    if (
        staking.eventScanOverlap !== undefined &&
        !isNonNegativeInteger(staking.eventScanOverlap)
    ) {
        throw new Error("Invalid staking event scan overlap.");
    }

    if (
        staking.eventScanConcurrency !== undefined &&
        !isPositiveInteger(staking.eventScanConcurrency)
    ) {
        throw new Error("Invalid staking event scan concurrency.");
    }

    if (
        staking.positionBatchSize !== undefined &&
        !isPositiveInteger(staking.positionBatchSize)
    ) {
        throw new Error("Invalid staking position batch size.");
    }

    if (
        staking.cacheDuration !== undefined &&
        !isPositiveInteger(staking.cacheDuration)
    ) {
        throw new Error("Invalid staking cache duration.");
    }

    if (staking.transaction) {
        if (
            !isPositiveInteger(staking.transaction.confirmations) ||
            !isPositiveInteger(staking.transaction.timeout)
        ) {
            throw new Error("Invalid staking transaction settings.");
        }
    }
}

/**
 * Validate Uniswap V4 liquidity configuration.
 */
function validateLiquidity(config) {
    if (!config.liquidity) {
        return;
    }

    const liquidity = config.liquidity;
    const poolKey = liquidity.poolKey;

    if (
        liquidity.chainId !== config.network.chainId
    ) {
        throw new Error("Liquidity network chain ID mismatch.");
    }

    if (
        !isValidContractAddress(liquidity.poolManager) ||
        !isValidContractAddress(liquidity.reservesLens)
    ) {
        throw new Error("Invalid liquidity contract address.");
    }

    if (
        typeof liquidity.expectedPoolId !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(liquidity.expectedPoolId)
    ) {
        throw new Error("Invalid expected liquidity pool ID.");
    }

    if (!isPositiveInteger(liquidity.refreshInterval)) {
        throw new Error("Invalid liquidity refresh interval.");
    }

    if (!poolKey) {
        throw new Error("Liquidity pool key is missing.");
    }

    if (
        !isValidAddress(poolKey.currency0) ||
        !isValidAddress(poolKey.currency1) ||
        poolKey.currency0.toLowerCase() ===
            poolKey.currency1.toLowerCase()
    ) {
        throw new Error("Invalid liquidity pool currencies.");
    }

    if (
        !Number.isSafeInteger(poolKey.fee) ||
        poolKey.fee < 0 ||
        poolKey.fee > 1000000
    ) {
        throw new Error("Invalid liquidity pool fee.");
    }

    if (
        !Number.isSafeInteger(poolKey.tickSpacing) ||
        poolKey.tickSpacing <= 0
    ) {
        throw new Error("Invalid liquidity tick spacing.");
    }

    if (!isValidAddress(poolKey.hooks)) {
        throw new Error("Invalid liquidity hooks address.");
    }
}

/**
 * Validate external JavaScript dependencies.
 */
function validateDependencies(config) {
    if (!config.dependencies) {
        return;
    }

    for (const [name, dependency] of Object.entries(
        config.dependencies
    )) {
        if (
            !dependency ||
            typeof dependency.version !== "string" ||
            !dependency.version.trim() ||
            !isValidHttpsUrl(dependency.source)
        ) {
            throw new Error(
                `Invalid dependency configuration: ${name}`
            );
        }
    }
}

/**
 * Validate Reown AppKit settings.
 */
function validateAppKit(config) {
    if (!config.appKit) {
        return;
    }

    const appKit = config.appKit;

    if (
        typeof appKit.projectId !== "string" ||
        !appKit.projectId.trim()
    ) {
        throw new Error("Invalid AppKit project ID.");
    }

    if (
        !Array.isArray(appKit.metadata?.icons) ||
        !isValidHttpsUrl(appKit.metadata.url)
    ) {
        throw new Error("Invalid AppKit metadata.");
    }

    for (const iconUrl of appKit.metadata.icons) {
        if (!isValidHttpsUrl(iconUrl)) {
            throw new Error("Invalid AppKit icon URL.");
        }
    }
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
        if (error.name === "AbortError") {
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
 * Cache expiration is enforced when reading the cache.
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
 * Load and validate the last valid configuration.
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
            !parsed.version ||
            !Number.isFinite(parsed.savedAt)
        ) {
            return null;
        }

        const now = Date.now();
        const cacheAge = now - parsed.savedAt;

        if (
            cacheAge < -MAX_FUTURE_CACHE_SKEW ||
            cacheAge > CACHE_MAX_AGE
        ) {
            console.warn(
                "[JosJis Config] Cached configuration has expired."
            );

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

            // Preserve the previously loaded valid configuration.
            if (currentConfig && currentVersion) {
                console.warn(
                    "[JosJis Config] Keeping the previous valid in-memory configuration."
                );

                return currentConfig;
            }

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
