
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
 * 1. Load app-config.json and version.json.
 * 2. Validate configuration structure and compatibility.
 * 3. Validate blockchain addresses and network settings.
 * 4. Remove documentation-only properties before validation.
 * 5. Retry failed configuration requests.
 * 6. Cache the latest valid configuration.
 * 7. Recover from temporary network failures.
 * 8. Preserve valid active configuration during refresh failures.
 * 9. Provide a consistent configuration API.
 *
 * ============================================================
 */

const CONFIG_URL = new URL("./app-config.json", import.meta.url);
const VERSION_URL = new URL("./version.json", import.meta.url);

const CONFIG_LOADER_VERSION = "1.1.0";
const SUPPORTED_CONFIG_SCHEMA_VERSION = 1;

const CACHE_KEY = "josjis_central_config_v1";
const CACHE_FORMAT_VERSION = 1;

const FETCH_TIMEOUT = 10000;
const FETCH_RETRY_ATTEMPTS = 2;
const FETCH_RETRY_DELAY = 1000;

const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000;

let currentConfig = null;
let currentVersion = null;
let loadingPromise = null;

/**
 * Remove documentation-only properties recursively.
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
 * Create an immutable object recursively.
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
 * Validate semantic version format.
 */
function parseVersion(version) {
    if (
        typeof version !== "string" ||
        !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
    ) {
        throw new Error("Invalid semantic version.");
    }

    const parts = version.split(".").map(Number);

    if (parts.some((part) => !Number.isSafeInteger(part))) {
        throw new Error("Semantic version contains invalid numbers.");
    }

    return parts;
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
    const a = parseVersion(versionA);
    const b = parseVersion(versionB);

    for (let index = 0; index < 3; index++) {
        if (a[index] > b[index]) return 1;
        if (a[index] < b[index]) return -1;
    }

    return 0;
}

/**
 * Validate an Ethereum-compatible address.
 */
function isValidAddress(address, allowZero = false) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        return false;
    }

    if (!allowZero && /^0x0{40}$/i.test(address)) {
        return false;
    }

    return true;
}

/**
 * Validate an HTTP or HTTPS URL.
 */
function isValidUrl(value, allowedProtocols = ["https:"]) {
    if (typeof value !== "string" || !value.trim()) {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            allowedProtocols.includes(url.protocol) &&
            Boolean(url.hostname)
        );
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
 * Validate required text values.
 */
function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
}

/**
 * Validate a real calendar date using YYYY-MM-DD format.
 */
function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime())) {
        return false;
    }

    return date.toISOString().slice(0, 10) === value;
}

/**
 * Validate configuration version metadata.
 */
function validateVersion(config, version) {
    if (
        !version ||
        typeof version !== "object" ||
        Array.isArray(version)
    ) {
        throw new Error("Invalid configuration version metadata.");
    }

    if (
        !Number.isSafeInteger(version.schemaVersion) ||
        version.schemaVersion <= 0
    ) {
        throw new Error("Invalid configuration schema version.");
    }

    if (version.schemaVersion !== SUPPORTED_CONFIG_SCHEMA_VERSION) {
        throw new Error(
            `Unsupported configuration schema version: ${version.schemaVersion}.`
        );
    }

    if (
        !isNonEmptyString(version.configVersion) ||
        !isNonEmptyString(version.minimumLoaderVersion)
    ) {
        throw new Error("Configuration version metadata is incomplete.");
    }

    parseVersion(version.configVersion);
    parseVersion(version.minimumLoaderVersion);

    if (config.schemaVersion !== version.schemaVersion) {
        throw new Error("Configuration schema version mismatch.");
    }

    if (config.configVersion !== version.configVersion) {
        throw new Error("Configuration version mismatch between files.");
    }

    if (
        compareVersions(
            CONFIG_LOADER_VERSION,
            version.minimumLoaderVersion
        ) < 0
    ) {
        throw new Error(
            "This configuration requires a newer configuration loader."
        );
    }

    if (!isValidDate(version.updatedAt)) {
        throw new Error("Invalid configuration update date.");
    }

    if (
        config.updatedAt !== undefined &&
        config.updatedAt !== version.updatedAt
    ) {
        throw new Error("Configuration update dates do not match.");
    }
}

/**
 * Validate application information.
 */
function validateApp(config) {
    const app = config.app;

    if (
        !app ||
        typeof app !== "object" ||
        Array.isArray(app)
    ) {
        throw new Error("Application configuration is missing.");
    }

    if (
        !isNonEmptyString(app.name) ||
        !isNonEmptyString(app.description) ||
        !isNonEmptyString(app.environment) ||
        !isNonEmptyString(app.tagline) ||
        !isNonEmptyString(app.defaultTokenSymbol) ||
        !isValidUrl(app.websiteUrl)
    ) {
        throw new Error("Invalid application information.");
    }

    if (!isPositiveInteger(app.defaultChainId)) {
        throw new Error("Invalid default application chain ID.");
    }
}

/**
 * Validate blockchain network configuration.
 */
function validateNetwork(config) {
    const network = config.network;

    if (
        !network ||
        typeof network !== "object" ||
        Array.isArray(network)
    ) {
        throw new Error("Network configuration is missing.");
    }

    if (
        !isPositiveInteger(network.chainId) ||
        !isNonEmptyString(network.name) ||
        !isNonEmptyString(network.rpcNetwork)
    ) {
        throw new Error("Invalid blockchain network configuration.");
    }

    const expectedHex = `0x${network.chainId.toString(16)}`;

    if (
        typeof network.chainHex !== "string" ||
        network.chainHex.toLowerCase() !== expectedHex.toLowerCase()
    ) {
        throw new Error("Network chain ID and hexadecimal ID do not match.");
    }

    if (
        !network.nativeCurrency ||
        !isNonEmptyString(network.nativeCurrency.name) ||
        !isNonEmptyString(network.nativeCurrency.symbol) ||
        !Number.isInteger(network.nativeCurrency.decimals) ||
        network.nativeCurrency.decimals < 0 ||
        network.nativeCurrency.decimals > 255
    ) {
        throw new Error("Invalid native currency configuration.");
    }

    const explorer = network.explorer;

    if (
        !explorer ||
        !isNonEmptyString(explorer.name) ||
        !isValidUrl(explorer.baseUrl) ||
        !isValidUrl(explorer.addressUrl) ||
        !isValidUrl(explorer.tokenUrl) ||
        !isValidUrl(explorer.transactionUrl)
    ) {
        throw new Error("Invalid blockchain explorer configuration.");
    }

    if (config.app.defaultChainId !== network.chainId) {
        throw new Error("Application and network chain IDs do not match.");
    }

    if (
        config.app.defaultTokenSymbol !== "JJS" ||
        network.nativeCurrency.symbol !== "POL"
    ) {
        throw new Error("Default token or native currency mismatch.");
    }
}

/**
 * Validate RPC configuration.
 */
function validateRPC(config) {
    const rpc = config.rpc;

    if (
        !rpc ||
        typeof rpc !== "object" ||
        Array.isArray(rpc) ||
        !Array.isArray(rpc.endpoints)
    ) {
        throw new Error("RPC endpoints configuration is missing.");
    }

    if (!isPositiveInteger(rpc.timeout)) {
        throw new Error("Invalid RPC timeout setting.");
    }

    const enabledEndpoints = rpc.endpoints.filter(
        (endpoint) => endpoint && endpoint.enabled === true
    );

    if (enabledEndpoints.length === 0) {
        throw new Error("No enabled RPC endpoint is available.");
    }

    const names = new Set();
    const priorities = new Set();

    for (const endpoint of rpc.endpoints) {
        if (
            !endpoint ||
            typeof endpoint !== "object" ||
            Array.isArray(endpoint) ||
            !isNonEmptyString(endpoint.name) ||
            !isValidUrl(endpoint.url) ||
            typeof endpoint.enabled !== "boolean"
        ) {
            throw new Error("Invalid RPC endpoint.");
        }

        if (names.has(endpoint.name)) {
            throw new Error("Duplicate RPC endpoint name.");
        }

        names.add(endpoint.name);

        if (endpoint.priority !== undefined) {
            if (!isPositiveInteger(endpoint.priority)) {
                throw new Error("Invalid RPC endpoint priority.");
            }

            if (priorities.has(endpoint.priority)) {
                throw new Error("Duplicate RPC endpoint priority.");
            }

            priorities.add(endpoint.priority);
        }
    }

    for (const key of [
        "retryAttempts",
        "retryDelay",
        "healthCheckInterval",
        "failureThreshold",
        "cooldownPeriod"
    ]) {
        if (
            rpc[key] !== undefined &&
            (!Number.isSafeInteger(rpc[key]) || rpc[key] < 0)
        ) {
            throw new Error(`Invalid RPC setting: ${key}.`);
        }
    }
}

/**
 * Validate smart contract addresses.
 */
function validateContracts(config) {
    const contracts = config.contracts;

    if (
        !contracts ||
        typeof contracts !== "object" ||
        Array.isArray(contracts)
    ) {
        throw new Error("Contract configuration is missing.");
    }

    if (!isValidAddress(contracts.JJS_TOKEN)) {
        throw new Error("Invalid JJS token contract address.");
    }

    if (!isValidAddress(contracts.JJS_STAKING)) {
        throw new Error("Invalid JJS staking contract address.");
    }

    for (const key of ["JJS_LOCKER", "JJS_LIQUIDITY"]) {
        if (
            contracts[key] !== null &&
            !isValidAddress(contracts[key])
        ) {
            throw new Error(`Invalid contract address: ${key}.`);
        }
    }
}

/**
 * Validate token metadata and contract consistency.
 */
function validateTokens(config) {
    const tokens = config.tokens;

    if (
        !tokens ||
        typeof tokens !== "object" ||
        Array.isArray(tokens)
    ) {
        throw new Error("Token configuration is missing.");
    }

    for (const symbol of ["JJS", "USDT0", "POL"]) {
        const token = tokens[symbol];

        if (
            !token ||
            typeof token !== "object" ||
            Array.isArray(token)
        ) {
            throw new Error(`Missing token configuration: ${symbol}.`);
        }

        if (
            token.symbol !== symbol ||
            !isNonEmptyString(token.name) ||
            !Number.isInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(`Invalid token metadata: ${symbol}.`);
        }

        if (token.standard === "NATIVE") {
            if (token.address !== null) {
                throw new Error("Native token address must be null.");
            }
        } else if (
            token.standard === "ERC20" &&
            !isValidAddress(token.address)
        ) {
            throw new Error(`Invalid ERC-20 address: ${symbol}.`);
        } else if (token.standard !== "ERC20") {
            throw new Error(`Unsupported token standard: ${symbol}.`);
        }
    }

    if (
        tokens.JJS.standard !== "ERC20" ||
        tokens.USDT0.standard !== "ERC20" ||
        tokens.POL.standard !== "NATIVE"
    ) {
        throw new Error(
            "Token standards do not match the expected configuration."
        );
    }

    if (
        tokens.JJS.address.toLowerCase() !==
        config.contracts.JJS_TOKEN.toLowerCase()
    ) {
        throw new Error("JJS token address mismatch.");
    }

    if (
        tokens.POL.symbol !== config.network.nativeCurrency.symbol ||
        tokens.POL.decimals !== config.network.nativeCurrency.decimals
    ) {
        throw new Error("Native token metadata mismatch.");
    }
}

/**
 * Validate dependency configuration.
 */
function validateDependencies(config) {
    const dependencies = config.dependencies;

    if (
        !dependencies ||
        typeof dependencies !== "object" ||
        Array.isArray(dependencies)
    ) {
        throw new Error("Dependency configuration is missing.");
    }

    const expectedDependencies = {
        ethers: "ethers",
        reownAppKit: "@reown/appkit",
        reownEthersAdapter: "@reown/appkit-adapter-ethers"
    };

    for (const [key, packageName] of Object.entries(expectedDependencies)) {
        const dependency = dependencies[key];

        if (
            !dependency ||
            typeof dependency !== "object" ||
            Array.isArray(dependency) ||
            !isNonEmptyString(dependency.version) ||
            !isValidUrl(dependency.source)
        ) {
            throw new Error(`Invalid dependency configuration: ${key}.`);
        }

        parseVersion(dependency.version);

        let sourceUrl;

        try {
            sourceUrl = new URL(dependency.source);
        } catch {
            throw new Error(`Invalid dependency source: ${key}.`);
        }

        const expectedPath = `/${packageName}@${dependency.version}`;

        if (
            sourceUrl.hostname !== "esm.sh" ||
            !sourceUrl.pathname.startsWith(expectedPath)
        ) {
            throw new Error(
                `Dependency source and version mismatch: ${key}.`
            );
        }
    }

    if (
        dependencies.reownAppKit.version !==
        dependencies.reownEthersAdapter.version
    ) {
        throw new Error(
            "Reown AppKit and Ethers Adapter versions must match."
        );
    }
}

/**
 * Validate staking configuration.
 */
function validateStaking(config) {
    if (config.staking === undefined) {
        return;
    }

    const staking = config.staking;

    if (
        !staking ||
        typeof staking !== "object" ||
        Array.isArray(staking) ||
        !isValidAddress(staking.contractAddress) ||
        staking.contractAddress.toLowerCase() !==
            config.contracts.JJS_STAKING.toLowerCase()
    ) {
        throw new Error("Invalid staking contract configuration.");
    }

    for (const key of [
        "deploymentBlock",
        "autoRefresh",
        "logChunkSize",
        "positionBatchSize",
        "cacheDuration"
    ]) {
        if (!isPositiveInteger(staking[key])) {
            throw new Error(`Invalid staking setting: ${key}.`);
        }
    }

    for (const key of [
        "eventScanOverlap",
        "eventScanConcurrency"
    ]) {
        if (
            staking[key] !== undefined &&
            !isPositiveInteger(staking[key])
        ) {
            throw new Error(`Invalid staking setting: ${key}.`);
        }
    }

    if (
        !staking.transaction ||
        typeof staking.transaction !== "object" ||
        !isPositiveInteger(staking.transaction.confirmations) ||
        !isPositiveInteger(staking.transaction.timeout)
    ) {
        throw new Error("Invalid staking transaction configuration.");
    }
}

/**
 * Validate liquidity configuration.
 */
function validateLiquidity(config) {
    if (config.liquidity === undefined) {
        return;
    }

    const liquidity = config.liquidity;

    if (
        !liquidity ||
        typeof liquidity !== "object" ||
        Array.isArray(liquidity)
    ) {
        throw new Error("Invalid liquidity configuration.");
    }

    const poolKey = liquidity.poolKey;

    if (
        liquidity.chainId !== config.network.chainId ||
        !isValidAddress(liquidity.poolManager) ||
        !isValidAddress(liquidity.reservesLens) ||
        !/^0x[a-fA-F0-9]{64}$/.test(liquidity.expectedPoolId || "")
    ) {
        throw new Error("Invalid liquidity configuration.");
    }

    if (
        !poolKey ||
        typeof poolKey !== "object" ||
        Array.isArray(poolKey) ||
        !isValidAddress(poolKey.currency0) ||
        !isValidAddress(poolKey.currency1) ||
        !isValidAddress(poolKey.hooks, true) ||
        !Number.isInteger(poolKey.fee) ||
        poolKey.fee < 0 ||
        poolKey.fee > 1000000 ||
        !Number.isInteger(poolKey.tickSpacing) ||
        poolKey.tickSpacing <= 0
    ) {
        throw new Error("Invalid liquidity pool key.");
    }

    const currencies = [
        poolKey.currency0.toLowerCase(),
        poolKey.currency1.toLowerCase()
    ];

    if (
        currencies[0] === currencies[1] ||
        !currencies.includes(config.tokens.JJS.address.toLowerCase()) ||
        !currencies.includes(config.tokens.USDT0.address.toLowerCase())
    ) {
        throw new Error("Liquidity pool token configuration mismatch.");
    }

    if (!isPositiveInteger(liquidity.refreshInterval)) {
        throw new Error("Invalid liquidity refresh interval.");
    }
}

/**
 * Validate donation configuration.
 */
function validateDonations(config) {
    if (config.donations === undefined) {
        return;
    }

    const donations = config.donations;

    if (
        !donations ||
        typeof donations !== "object" ||
        Array.isArray(donations) ||
        !isValidAddress(donations.walletAddress) ||
        !Array.isArray(donations.supportedTokens) ||
        donations.supportedTokens.length === 0
    ) {
        throw new Error("Invalid donation configuration.");
    }

    const uniqueTokens = new Set();

    for (const symbol of donations.supportedTokens) {
        if (
            !isNonEmptyString(symbol) ||
            !config.tokens[symbol] ||
            uniqueTokens.has(symbol)
        ) {
            throw new Error(
                `Unsupported or duplicate donation token: ${symbol}.`
            );
        }

        uniqueTokens.add(symbol);
    }
}

/**
 * Validate required Reown AppKit configuration.
 */
function validateAppKit(config) {
    const appKit = config.appKit;

    if (
        !appKit ||
        typeof appKit !== "object" ||
        Array.isArray(appKit)
    ) {
        throw new Error("AppKit configuration is required.");
    }

    if (
        !isNonEmptyString(appKit.projectId) ||
        appKit.network !== config.network.rpcNetwork
    ) {
        throw new Error("Invalid AppKit project or network configuration.");
    }

    if (
        typeof appKit.enableReconnect !== "boolean" ||
        typeof appKit.enableAnalytics !== "boolean"
    ) {
        throw new Error("Invalid AppKit feature configuration.");
    }

    const metadata = appKit.metadata;

    if (
        !metadata ||
        typeof metadata !== "object" ||
        Array.isArray(metadata) ||
        !isNonEmptyString(metadata.name) ||
        !isNonEmptyString(metadata.description) ||
        !isValidUrl(metadata.url)
    ) {
        throw new Error("Invalid AppKit metadata.");
    }

    if (
        !Array.isArray(metadata.icons) ||
        metadata.icons.length === 0 ||
        !metadata.icons.every((url) => isValidUrl(url))
    ) {
        throw new Error("Invalid AppKit metadata icons.");
    }

    if (
        metadata.url.replace(/\/+$/, "") !==
        config.app.websiteUrl.replace(/\/+$/, "")
    ) {
        throw new Error("AppKit metadata URL does not match website URL.");
    }
}

/**
 * Validate social links.
 */
function validateSocial(config) {
    if (config.social === undefined) {
        return;
    }

    if (
        !config.social ||
        typeof config.social !== "object" ||
        Array.isArray(config.social)
    ) {
        throw new Error("Invalid social configuration.");
    }

    for (const [key, url] of Object.entries(config.social)) {
        if (!isValidUrl(url)) {
            throw new Error(`Invalid social link: ${key}.`);
        }
    }
}

/**
 * Validate the complete configuration.
 *
 * Documentation-only properties are removed from temporary
 * copies before any validation is performed.
 *
 * The original remote and cached objects remain unchanged.
 */
function validateConfig(config, version) {
    if (
        !config ||
        typeof config !== "object" ||
        Array.isArray(config)
    ) {
        throw new Error("Invalid application configuration.");
    }

    const cleanConfig = removeDocumentationProperties(config);
    const cleanVersion = removeDocumentationProperties(version);

    if (
        !Number.isSafeInteger(cleanConfig.schemaVersion) ||
        cleanConfig.schemaVersion !== SUPPORTED_CONFIG_SCHEMA_VERSION
    ) {
        throw new Error(
            `Unsupported configuration schema version: ${cleanConfig.schemaVersion}.`
        );
    }

    validateVersion(cleanConfig, cleanVersion);
    validateApp(cleanConfig);
    validateNetwork(cleanConfig);
    validateRPC(cleanConfig);
    validateContracts(cleanConfig);
    validateTokens(cleanConfig);
    validateDependencies(cleanConfig);
    validateStaking(cleanConfig);
    validateLiquidity(cleanConfig);
    validateDonations(cleanConfig);
    validateAppKit(cleanConfig);
    validateSocial(cleanConfig);

    return true;
}

/**
 * Fetch and parse a JSON file with timeout protection.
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
 * Wait before retrying a failed request.
 */
function wait(milliseconds) {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

/**
 * Fetch both configuration files with retry protection.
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

            validateConfig(rawConfig, rawVersion);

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
                await wait(FETCH_RETRY_DELAY * (attempt + 1));
            }
        }
    }

    throw lastError || new Error("Configuration fetch failed.");
}

/**
 * Save the latest validated raw configuration.
 *
 * Raw configuration is retained so version and schema
 * validation can be repeated during cache recovery.
 */
function saveLocalCache(rawConfig, rawVersion) {
    try {
        if (typeof localStorage === "undefined") {
            return;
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

    } catch (error) {
        console.warn(
            "[JosJis Config] Local cache unavailable:",
            error.message
        );
    }
}

/**
 * Load and validate the last saved configuration.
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
            parsed.formatVersion !== CACHE_FORMAT_VERSION ||
            !parsed.config ||
            !parsed.version ||
            !Number.isFinite(parsed.savedAt) ||
            parsed.savedAt > Date.now()
        ) {
            throw new Error("Invalid local cache format.");
        }

        if (Date.now() - parsed.savedAt > MAX_CACHE_AGE) {
            throw new Error("Local configuration cache has expired.");
        }

        validateConfig(parsed.config, parsed.version);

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
 */
function activateConfiguration(rawConfig, rawVersion) {
    const cleanConfig = removeDocumentationProperties(rawConfig);
    const cleanVersion = removeDocumentationProperties(rawVersion);

    currentConfig = deepFreeze(cleanConfig);
    currentVersion = deepFreeze(cleanVersion);
}

/**
 * Load centralized configuration.
 *
 * Options:
 * - forceRefresh: Fetch configuration again.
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
 */
export function getConfigValue(path, fallback = undefined) {
    const config = getConfig();

    if (
        typeof path !== "string" ||
        !path.trim()
    ) {
        return fallback;
    }

    const result = path.split(".").reduce(
        (value, key) => {
            if (
                value === null ||
                value === undefined ||
                !Object.prototype.hasOwnProperty.call(value, key)
            ) {
                return undefined;
            }

            return value[key];
        },
        config
    );

    return result === undefined ? fallback : result;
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
