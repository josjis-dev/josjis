/**
 * Manages public read-only RPC connections.
 * Wallet connections and transaction signing are handled separately.
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

if (!APP_CONFIG) {
    throw new Error("Central configuration is unavailable.");
}

// ============================================================
// DEPENDENCIES
// ============================================================

const ETHERS_SOURCE = APP_CONFIG.dependencies?.ethers?.source;

if (
    typeof ETHERS_SOURCE !== "string" ||
    !ETHERS_SOURCE.startsWith("https://")
) {
    throw new Error("Invalid Ethers.js dependency source.");
}

const {
    FetchRequest,
    JsonRpcProvider
} = await import(ETHERS_SOURCE);

// ============================================================
// CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;
const RPC_CONFIG_DATA = APP_CONFIG.rpc;

if (
    !NETWORK_CONFIG ||
    !RPC_CONFIG_DATA ||
    !Array.isArray(RPC_CONFIG_DATA.endpoints)
) {
    throw new Error("Invalid network or RPC configuration.");
}

const NETWORK_NAME = NETWORK_CONFIG.name;
const CHAIN_ID = Number(NETWORK_CONFIG.chainId);

const RPC_TIMEOUT = Number(
    RPC_CONFIG_DATA.timeout ?? 8000
);

const RETRY_ATTEMPTS = Number(
    RPC_CONFIG_DATA.retryAttempts ?? 0
);

const RETRY_DELAY = Number(
    RPC_CONFIG_DATA.retryDelay ?? 1000
);

const HEALTH_CHECK_INTERVAL = Number(
    RPC_CONFIG_DATA.healthCheckInterval ?? 30000
);

const FAILURE_THRESHOLD = Number(
    RPC_CONFIG_DATA.failureThreshold ?? 2
);

const COOLDOWN_PERIOD = Number(
    RPC_CONFIG_DATA.cooldownPeriod ?? 30000
);

function isPositiveInteger(value) {
    return Number.isSafeInteger(value) && value > 0;
}

if (
    typeof NETWORK_NAME !== "string" ||
    !NETWORK_NAME.trim()
) {
    throw new Error("Invalid blockchain network name.");
}

if (!isPositiveInteger(CHAIN_ID)) {
    throw new Error("Invalid blockchain chain ID.");
}

if (!isPositiveInteger(RPC_TIMEOUT)) {
    throw new Error("Invalid RPC timeout.");
}

if (
    !Number.isInteger(RETRY_ATTEMPTS) ||
    RETRY_ATTEMPTS < 0 ||
    RETRY_ATTEMPTS > 5
) {
    throw new Error("Invalid RPC retry attempts.");
}

if (!Number.isFinite(RETRY_DELAY) || RETRY_DELAY < 0) {
    throw new Error("Invalid RPC retry delay.");
}

if (!isPositiveInteger(HEALTH_CHECK_INTERVAL)) {
    throw new Error("Invalid RPC health check interval.");
}

if (!isPositiveInteger(FAILURE_THRESHOLD)) {
    throw new Error("Invalid RPC failure threshold.");
}

if (!isPositiveInteger(COOLDOWN_PERIOD)) {
    throw new Error("Invalid RPC cooldown period.");
}

// ============================================================
// ENDPOINT VALIDATION
// ============================================================

function validateEndpointUrl(value, name) {
    if (typeof value !== "string" || !value.trim()) {
        throw new Error(
            `Invalid URL for RPC endpoint: ${name}`
        );
    }

    let parsed;

    try {
        parsed = new URL(value);
    } catch {
        throw new Error(
            `Malformed URL for RPC endpoint: ${name}`
        );
    }

    if (
        parsed.protocol !== "https:" ||
        !parsed.hostname ||
        parsed.username ||
        parsed.password
    ) {
        throw new Error(
            `RPC endpoint must use a valid HTTPS URL: ${name}`
        );
    }

    return parsed.href;
}

const enabledEndpoints = RPC_CONFIG_DATA.endpoints.filter(
    endpoint => endpoint?.enabled === true
);

if (enabledEndpoints.length === 0) {
    throw new Error(
        "No enabled RPC endpoints are configured."
    );
}

const seenUrls = new Set();

const RPC_ENDPOINTS = Object.freeze(
    enabledEndpoints
        .map((endpoint, index) => {
            if (
                typeof endpoint.name !== "string" ||
                !endpoint.name.trim()
            ) {
                throw new Error(
                    "RPC endpoint name is invalid."
                );
            }

            const url = validateEndpointUrl(
                endpoint.url,
                endpoint.name
            );

            const normalizedUrl = url.replace(/\/+$/, "");

            if (seenUrls.has(normalizedUrl)) {
                throw new Error(
                    `Duplicate RPC endpoint URL: ${endpoint.name}`
                );
            }

            seenUrls.add(normalizedUrl);

            const priority = Number(
                endpoint.priority ?? index + 1
            );

            if (!isPositiveInteger(priority)) {
                throw new Error(
                    `Invalid priority for RPC endpoint: ${endpoint.name}`
                );
            }

            return Object.freeze({
                name: endpoint.name.trim(),
                url,
                priority,
                originalIndex: index
            });
        })
        .sort((a, b) =>
            a.priority - b.priority ||
            a.originalIndex - b.originalIndex
        )
);

// ============================================================
// PROVIDER INITIALIZATION
// ============================================================

const providers = RPC_ENDPOINTS.map(endpoint => {
    const request = new FetchRequest(endpoint.url);

    request.timeout = RPC_TIMEOUT;

    const provider = new JsonRpcProvider(
        request,
        CHAIN_ID,
        {
            staticNetwork: true
        }
    );

    return {
        name: endpoint.name,
        url: endpoint.url,
        priority: endpoint.priority,
        provider
    };
});

// ============================================================
// MANAGER STATE
// ============================================================

let activeProviderIndex = 0;
let checkingPromise = null;
let nextRequestId = 0;
let latestProviderUpdateRequestId = 0;

const healthStates = providers.map(() => ({
    healthy: null,
    checkedAt: 0,
    failures: 0,
    cooldownUntil: 0,
    lastError: null,
    lastErrorMessage: null,
    lastErrorCode: null
}));

const healthCheckPromises = providers.map(() => null);
const healthOperationIds = providers.map(() => 0);

// ============================================================
// ERROR UTILITIES
// ============================================================

function getErrorMessage(error) {
    if (error instanceof Error) {
        return error.message;
    }

    if (typeof error === "string") {
        return error;
    }

    try {
        return JSON.stringify(error);
    } catch {
        return String(error);
    }
}

function getErrorCode(error) {
    const details = getErrorDetails(error);

    for (const item of details) {
        if (
            typeof item.code === "string" ||
            typeof item.code === "number"
        ) {
            return String(item.code);
        }
    }

    return null;
}

function createEndpointError(endpoint, cause) {
    const message = getErrorMessage(cause);

    const error = new Error(
        `RPC endpoint ${endpoint.name} failed: ${message}`
    );

    error.name = "RpcEndpointError";
    error.code = "RPC_UNAVAILABLE";
    error.endpoint = endpoint.name;
    error.endpointUrl = endpoint.url;
    error.cause = cause;

    const originalCode = getErrorCode(cause);

    if (originalCode) {
        error.originalCode = originalCode;
    }

    return error;
}

// ============================================================
// TIMEOUT HANDLER
// ============================================================

function createTimeoutError(timeout, operation) {
    const error = new Error(
        `${operation} timed out after ${timeout} ms.`
    );

    error.name = "RpcTimeoutError";
    error.code = "TIMEOUT";
    error.timeout = timeout;
    error.operation = operation;

    return error;
}

function withTimeout(
    promise,
    timeout = RPC_TIMEOUT,
    operation = "RPC operation"
) {
    if (!isPositiveInteger(timeout)) {
        return Promise.reject(
            new Error("Invalid RPC operation timeout.")
        );
    }

    let timer;

    const sourcePromise = Promise.resolve(promise);

    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(
                createTimeoutError(timeout, operation)
            );
        }, timeout);
    });

    return Promise.race([
        sourcePromise,
        timeoutPromise
    ]).finally(() => {
        clearTimeout(timer);
    });
}

// ============================================================
// RETRY DELAY
// ============================================================

function wait(milliseconds) {
    if (milliseconds <= 0) {
        return Promise.resolve();
    }

    return new Promise(resolve => {
        setTimeout(resolve, milliseconds);
    });
}

// ============================================================
// ERROR INSPECTION
// ============================================================

function getErrorDetails(error) {
    const details = [];
    const queue = [error];
    const visited = new Set();

    while (queue.length > 0 && details.length < 16) {
        const current = queue.shift();

        if (
            !current ||
            typeof current !== "object" ||
            visited.has(current)
        ) {
            continue;
        }

        visited.add(current);
        details.push(current);

        if (current.error) {
            queue.push(current.error);
        }

        if (current.info?.error) {
            queue.push(current.info.error);
        }

        if (current.cause) {
            queue.push(current.cause);
        }

        if (current.response) {
            queue.push(current.response);
        }

        if (current.data?.error) {
            queue.push(current.data.error);
        }
    }

    return details;
}

// ============================================================
// HTTP STATUS EXTRACTION
// ============================================================

function getHttpStatus(details) {
    for (const item of details) {
        const candidates = [
            item.status,
            item.statusCode,
            item.response?.status,
            item.info?.response?.status
        ];

        for (const candidate of candidates) {
            const status = Number(candidate);

            if (
                Number.isInteger(status) &&
                status >= 100 &&
                status <= 599
            ) {
                return status;
            }
        }
    }

    const message = details
        .map(item => [
            item.shortMessage,
            item.message,
            item.reason,
            item.statusText
        ].filter(Boolean).join(" "))
        .join(" ");

    const match = message.match(
        /(?:server response|response status|http|status code)\s*[:=]?\s*(401|403|408|425|429|500|502|503|504)\b/i
    );

    return match ? Number(match[1]) : null;
}

// ============================================================
// RETRYABLE ERROR CLASSIFICATION
// ============================================================

function isRetryableRpcError(error) {
    if (!error) {
        return false;
    }

    const details = getErrorDetails(error);

    const nonRetryableCodes = new Set([
        "CALL_EXCEPTION",
        "INVALID_ARGUMENT",
        "MISSING_ARGUMENT",
        "UNEXPECTED_ARGUMENT",
        "BAD_DATA",
        "BUFFER_OVERRUN",
        "NUMERIC_FAULT",
        "ACTION_REJECTED",
        "INSUFFICIENT_FUNDS",
        "NONCE_EXPIRED",
        "REPLACEMENT_UNDERPRICED",
        "UNSUPPORTED_OPERATION",
        "NETWORK_MISMATCH"
    ]);

    if (
        details.some(item =>
            nonRetryableCodes.has(item.code)
        )
    ) {
        return false;
    }

    const retryableCodes = new Set([
        "NETWORK_ERROR",
        "SERVER_ERROR",
        "TIMEOUT",
        "ECONNRESET",
        "ECONNREFUSED",
        "ENOTFOUND",
        "EAI_AGAIN",
        "ETIMEDOUT",
        "UND_ERR_CONNECT_TIMEOUT",
        "UND_ERR_SOCKET"
    ]);

    if (
        details.some(item =>
            retryableCodes.has(item.code)
        )
    ) {
        return true;
    }

    const status = getHttpStatus(details);

    if (status !== null) {
        return new Set([
            401,
            403,
            408,
            425,
            429,
            500,
            502,
            503,
            504
        ]).has(status);
    }

    const message = details
        .map(item => [
            item.shortMessage,
            item.message,
            item.reason,
            item.statusText
        ].filter(Boolean).join(" "))
        .join(" ")
        .toLowerCase();

    const retryableMessages = [
        "timeout",
        "timed out",
        "failed to fetch",
        "fetch failed",
        "network error",
        "network request failed",
        "connection refused",
        "connection reset",
        "connection closed",
        "socket hang up",
        "socket disconnected",
        "server error",
        "service unavailable",
        "too many requests",
        "rate limit",
        "gateway timeout",
        "bad gateway",
        "internal server error",
        "temporarily unavailable",
        "server response 401",
        "server response 403",
        "response status 401",
        "response status 403",
        "http 401",
        "http 403",
        "status code 401",
        "status code 403"
    ];

    return retryableMessages.some(pattern =>
        message.includes(pattern)
    );
}

// ============================================================
// PROVIDER HEALTH STATE
// ============================================================

function markProviderHealthy(index, operationId) {
    if (
        operationId !== healthOperationIds[index]
    ) {
        return false;
    }

    const state = healthStates[index];

    state.healthy = true;
    state.checkedAt = Date.now();
    state.failures = 0;
    state.cooldownUntil = 0;
    state.lastError = null;
    state.lastErrorMessage = null;
    state.lastErrorCode = null;

    return true;
}

function markProviderFailed(index, operationId, error) {
    if (
        operationId !== healthOperationIds[index]
    ) {
        return false;
    }

    const state = healthStates[index];

    state.healthy = false;
    state.checkedAt = Date.now();
    state.failures += 1;
    state.lastError = error;
    state.lastErrorMessage = getErrorMessage(error);
    state.lastErrorCode = getErrorCode(error);

    if (state.failures >= FAILURE_THRESHOLD) {
        state.cooldownUntil =
            Date.now() + COOLDOWN_PERIOD;
    }

    return true;
}

// ============================================================
// ACTIVE PROVIDER
// ============================================================

export function getProvider() {
    return providers[activeProviderIndex].provider;
}

export function getActiveRPC() {
    const endpoint = providers[activeProviderIndex];

    return {
        name: endpoint.name,
        url: endpoint.url,
        priority: endpoint.priority,
        index: activeProviderIndex
    };
}

export function getRPCList() {
    return providers.map((endpoint, index) => {
        const health = healthStates[index];

        return {
            name: endpoint.name,
            url: endpoint.url,
            priority: endpoint.priority,
            active: index === activeProviderIndex,
            healthy: health.healthy,
            failures: health.failures,
            cooldownUntil: health.cooldownUntil,
            lastError: health.lastErrorMessage,
            lastErrorCode: health.lastErrorCode
        };
    });
}

function setActiveProvider(index, requestId = null) {
    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= providers.length
    ) {
        throw new Error("Invalid RPC provider index.");
    }

    if (
        requestId !== null &&
        requestId < latestProviderUpdateRequestId
    ) {
        return false;
    }

    if (requestId !== null) {
        latestProviderUpdateRequestId = requestId;
    }

    const changed = activeProviderIndex !== index;

    activeProviderIndex = index;

    if (changed) {
        console.info(
            `[josjis RPC] Active: ${providers[index].name}`
        );
    }

    return true;
}

// ============================================================
// CHECK SINGLE PROVIDER
// ============================================================

async function checkProvider(index, force = false) {
    const endpoint = providers[index];

    if (!endpoint) {
        return false;
    }

    const state = healthStates[index];
    const now = Date.now();

    if (!force && state.cooldownUntil > now) {
        return false;
    }

    if (
        !force &&
        state.healthy === true &&
        now - state.checkedAt < HEALTH_CHECK_INTERVAL
    ) {
        return true;
    }

    if (healthCheckPromises[index]) {
        return healthCheckPromises[index];
    }

    const operationId = ++healthOperationIds[index];

    const task = (async () => {
        try {
            const remoteChainId = await withTimeout(
                endpoint.provider.send("eth_chainId", []),
                RPC_TIMEOUT,
                `${endpoint.name} chain ID check`
            );

            if (
                typeof remoteChainId !== "string" ||
                !/^0x[0-9a-f]+$/i.test(remoteChainId)
            ) {
                const error = new Error(
                    `Invalid chain ID response from ${endpoint.name}: ${String(remoteChainId)}`
                );

                error.code = "INVALID_RPC_RESPONSE";

                throw error;
            }

            const actualChainId = Number(
                BigInt(remoteChainId)
            );

            if (
                !Number.isSafeInteger(actualChainId) ||
                actualChainId !== CHAIN_ID
            ) {
                const error = new Error(
                    `Incorrect network. Expected ${CHAIN_ID}, received ${actualChainId}.`
                );

                error.code = "NETWORK_MISMATCH";
                error.expectedChainId = CHAIN_ID;
                error.actualChainId = actualChainId;

                throw error;
            }

            const blockNumber = await withTimeout(
                endpoint.provider.getBlockNumber(),
                RPC_TIMEOUT,
                `${endpoint.name} block number check`
            );

            if (
                !Number.isSafeInteger(blockNumber) ||
                blockNumber < 0
            ) {
                const error = new Error(
                    `Invalid block number from ${endpoint.name}: ${String(blockNumber)}`
                );

                error.code = "INVALID_RPC_RESPONSE";

                throw error;
            }

            markProviderHealthy(index, operationId);

            return true;
        } catch (error) {
            markProviderFailed(index, operationId, error);

            console.warn(
                `[josjis RPC] ${endpoint.name} health check failed:`,
                {
                    message: getErrorMessage(error),
                    code: getErrorCode(error),
                    error
                }
            );

            return false;
        }
    })();

    healthCheckPromises[index] = task;

    try {
        return await task;
    } finally {
        if (healthCheckPromises[index] === task) {
            healthCheckPromises[index] = null;
        }
    }
}

// ============================================================
// CHECK ALL PROVIDERS
// ============================================================

export async function checkRPC() {
    if (checkingPromise) {
        return checkingPromise;
    }

    const requestId = ++nextRequestId;
    const startingIndex = activeProviderIndex;

    const task = (async () => {
        for (let i = 0; i < providers.length; i++) {
            const index =
                (startingIndex + i) % providers.length;

            const available = await checkProvider(
                index,
                true
            );

            if (available) {
                setActiveProvider(index, requestId);
                return true;
            }
        }

        console.error(
            "[josjis RPC] All RPC endpoints unavailable.",
            getRPCHealth()
        );

        return false;
    })();

    checkingPromise = task;

    try {
        return await task;
    } finally {
        if (checkingPromise === task) {
            checkingPromise = null;
        }
    }
}

// ============================================================
// GET HEALTHY PROVIDER
// ============================================================

export async function getHealthyProvider() {
    const currentIndex = activeProviderIndex;

    const available = await checkProvider(
        currentIndex
    );

    if (available) {
        return providers[currentIndex].provider;
    }

    console.warn(
        "[josjis RPC] Active RPC unavailable. Trying backup endpoints..."
    );

    const connected = await checkRPC();

    if (!connected) {
        const error = new Error(
            `All ${NETWORK_NAME} RPC endpoints are unavailable.`
        );

        error.code = "ALL_RPC_ENDPOINTS_UNAVAILABLE";
        error.endpoints = getRPCHealth();

        throw error;
    }

    return getProvider();
}

// ============================================================
// RPC REQUEST WITH NETWORK VALIDATION AND FAILOVER
// ============================================================

export async function rpcRequest(callback) {
    if (typeof callback !== "function") {
        throw new TypeError(
            "RPC request callback must be a function."
        );
    }

    const requestId = ++nextRequestId;
    const startingIndex = activeProviderIndex;

    const endpointsToTry = Math.min(
        providers.length,
        RETRY_ATTEMPTS + 1
    );

    let lastError = null;
    const endpointErrors = [];

    for (let i = 0; i < endpointsToTry; i++) {
        const index =
            (startingIndex + i) % providers.length;

        const endpoint = providers[index];

        const healthy = await checkProvider(index);

        if (!healthy) {
            const healthError = healthStates[index].lastError;

            const endpointError = createEndpointError(
                endpoint,
                healthError || new Error(
                    "Provider health check failed without an error detail."
                )
            );

            endpointErrors.push(endpointError);
            lastError = endpointError;

            console.warn(
                `[josjis RPC] Skipping ${endpoint.name}:`,
                {
                    message: endpointError.message,
                    originalCode: endpointError.originalCode,
                    cause: healthError
                }
            );

            if (i < endpointsToTry - 1 && RETRY_DELAY > 0) {
                await wait(RETRY_DELAY);
            }

            continue;
        }

        const operationId = healthOperationIds[index];

        try {
            const result = await withTimeout(
                Promise.resolve().then(() =>
                    callback(endpoint.provider)
                ),
                RPC_TIMEOUT,
                `${endpoint.name} RPC request`
            );

            setActiveProvider(index, requestId);

            return result;
        } catch (error) {
            lastError = error;

            markProviderFailed(index, operationId, error);

            console.warn(
                `[josjis RPC] ${endpoint.name} request failed:`,
                {
                    message: getErrorMessage(error),
                    code: getErrorCode(error),
                    error
                }
            );

            if (!isRetryableRpcError(error)) {
                throw error;
            }

            endpointErrors.push(
                createEndpointError(endpoint, error)
            );
        }

        if (i < endpointsToTry - 1 && RETRY_DELAY > 0) {
            const nextIndex =
                (index + 1) % providers.length;

            console.warn(
                `[josjis RPC] Switching to backup endpoint: ${providers[nextIndex].name}`
            );

            await wait(RETRY_DELAY);
        }
    }

    if (endpointErrors.length > 0) {
        const error = new Error(
            `RPC request failed. Checked ${endpointErrors.length} endpoint(s): ${endpointErrors.map(item => item.message).join(" | ")}`
        );

        error.name = "RpcFailoverError";
        error.code = "RPC_FAILOVER_FAILED";
        error.endpointErrors = endpointErrors;
        error.cause = lastError;

        throw error;
    }

    throw lastError || new Error(
        `All ${NETWORK_NAME} RPC endpoints failed.`
    );
}

// ============================================================
// INITIALIZE RPC MANAGER
// ============================================================

export async function initializeRPC() {
    console.info("[josjis RPC] Initializing...");

    const connected = await checkRPC();

    if (connected) {
        console.info(
            "[josjis RPC] Connection established:",
            getActiveRPC().name
        );
    } else {
        console.error(
            "[josjis RPC] Initialization failed.",
            getRPCHealth()
        );
    }

    return connected;
}

// ============================================================
// RPC HEALTH INFORMATION
// ============================================================

export function getRPCHealth() {
    return getRPCList().map(endpoint => ({
        name: endpoint.name,
        priority: endpoint.priority,
        active: endpoint.active,
        healthy: endpoint.healthy,
        failures: endpoint.failures,
        cooldownUntil: endpoint.cooldownUntil,
        lastError: endpoint.lastError,
        lastErrorCode: endpoint.lastErrorCode
    }));
}

// ============================================================
// RPC CONFIGURATION EXPORT
// ============================================================

export const RPC_CONFIG = Object.freeze({
    chainId: CHAIN_ID,
    timeout: RPC_TIMEOUT,
    retryAttempts: RETRY_ATTEMPTS,
    retryDelay: RETRY_DELAY,
    healthCheckInterval: HEALTH_CHECK_INTERVAL,
    failureThreshold: FAILURE_THRESHOLD,
    cooldownPeriod: COOLDOWN_PERIOD,
    totalEndpoints: providers.length,
    ethersVersion:
        APP_CONFIG.dependencies?.ethers?.version ?? "unknown"
});
