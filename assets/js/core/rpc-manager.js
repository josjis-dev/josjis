
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: RPC MANAGER
 * FILE: assets/js/core/rpc-manager.js
 * NETWORK: Polygon Mainnet
 * LIBRARY: Ethers.js
 * ============================================================
 *
 * PURPOSE:
 * Manages public read-only RPC connections for the JosJis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Load Ethers.js from the central dependency configuration.
 * - Initialize shared RPC providers.
 * - Verify RPC endpoint availability and network identity.
 * - Manage endpoint priority and automatic failover.
 * - Apply transport and operation timeouts.
 * - Retry temporary RPC failures.
 * - Protect active provider selection from concurrent updates.
 *
 * IMPORTANT:
 * This module does not connect wallets or sign transactions.
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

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
// 2. EXTERNAL DEPENDENCIES
// ============================================================

const ETHERS_SOURCE = APP_CONFIG.dependencies?.ethers?.source;

if (
    typeof ETHERS_SOURCE !== "string" ||
    !ETHERS_SOURCE.startsWith("https://")
) {
    throw new Error(
        "Invalid Ethers.js dependency source in app-config.json."
    );
}

const {
    FetchRequest,
    JsonRpcProvider
} = await import(ETHERS_SOURCE);


// ============================================================
// 3. RPC CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;
const RPC_CONFIG_DATA = APP_CONFIG.rpc;

if (
    !NETWORK_CONFIG ||
    !RPC_CONFIG_DATA ||
    !Array.isArray(RPC_CONFIG_DATA.endpoints)
) {
    throw new Error(
        "Invalid network or RPC configuration in app-config.json."
    );
}

const CHAIN_ID = Number(NETWORK_CONFIG.chainId);

const RPC_TIMEOUT = Number(
    RPC_CONFIG_DATA.timeout ?? 15000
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
    return Number.isInteger(value) && value > 0;
}

if (!isPositiveInteger(CHAIN_ID)) {
    throw new Error(
        "Invalid blockchain chain ID in app-config.json."
    );
}

if (!isPositiveInteger(RPC_TIMEOUT)) {
    throw new Error(
        "Invalid RPC timeout in app-config.json."
    );
}

if (
    !Number.isInteger(RETRY_ATTEMPTS) ||
    RETRY_ATTEMPTS < 0 ||
    RETRY_ATTEMPTS > 5
) {
    throw new Error(
        "Invalid RPC retry attempts configuration."
    );
}

if (
    !Number.isFinite(RETRY_DELAY) ||
    RETRY_DELAY < 0
) {
    throw new Error(
        "Invalid RPC retry delay configuration."
    );
}

if (!isPositiveInteger(HEALTH_CHECK_INTERVAL)) {
    throw new Error(
        "Invalid RPC health check interval."
    );
}

if (!isPositiveInteger(FAILURE_THRESHOLD)) {
    throw new Error(
        "Invalid RPC failure threshold."
    );
}

if (!isPositiveInteger(COOLDOWN_PERIOD)) {
    throw new Error(
        "Invalid RPC cooldown period."
    );
}


// ============================================================
// 4. RPC ENDPOINT CONFIGURATION
// ============================================================

const RPC_ENDPOINTS = Object.freeze(

    RPC_CONFIG_DATA.endpoints

        .filter(endpoint =>
            endpoint.enabled === true
        )

        .map((endpoint, index) => {

            if (
                typeof endpoint.name !== "string" ||
                !endpoint.name.trim() ||
                typeof endpoint.url !== "string" ||
                !endpoint.url.startsWith("https://")
            ) {
                throw new Error(
                    "Invalid RPC endpoint configuration."
                );
            }

            const priority = Number(
                endpoint.priority ?? index + 1
            );

            if (!isPositiveInteger(priority)) {
                throw new Error(
                    `Invalid priority for RPC endpoint: ${endpoint.name}`
                );
            }

            return Object.freeze({
                name: endpoint.name,
                url: endpoint.url,
                priority,
                originalIndex: index
            });

        })

        .sort((a, b) =>
            a.priority - b.priority ||
            a.originalIndex - b.originalIndex
        )

);

if (RPC_ENDPOINTS.length === 0) {
    throw new Error(
        "No enabled RPC endpoints are configured."
    );
}


// ============================================================
// 5. INITIALIZE RPC PROVIDERS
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
// 6. RPC MANAGER STATE
// ============================================================

let activeProviderIndex = 0;

let checkingPromise = null;

let nextRequestId = 0;

let latestProviderUpdateRequestId = 0;

const healthStates = providers.map(() => ({
    healthy: null,
    checkedAt: 0,
    failures: 0,
    cooldownUntil: 0
}));


// ============================================================
// 7. OPERATION TIMEOUT HANDLER
// ============================================================

function withTimeout(
    promise,
    timeout = RPC_TIMEOUT
) {

    let timer;

    const timeoutPromise = new Promise((_, reject) => {

        timer = setTimeout(() => {

            const error = new Error(
                `RPC operation timed out after ${timeout} ms.`
            );

            error.code = "TIMEOUT";

            reject(error);

        }, timeout);

    });

    return Promise.race([
        Promise.resolve(promise),
        timeoutPromise
    ]).finally(() => {
        clearTimeout(timer);
    });

}


// ============================================================
// 8. RETRY DELAY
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
// 9. ERROR CLASSIFICATION
// ============================================================

function getErrorDetails(error) {

    const details = [];
    const queue = [error];
    const visited = new Set();

    while (
        queue.length > 0 &&
        details.length < 12
    ) {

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

    }

    return details;

}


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
        "UNSUPPORTED_OPERATION"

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

    const retryableHttpStatuses = new Set([
        408,
        425,
        429,
        500,
        502,
        503,
        504
    ]);

    if (
        details.some(item =>
            retryableHttpStatuses.has(
                Number(item.status ?? item.statusCode)
            )
        )
    ) {
        return true;
    }

    const combinedMessage = details
        .map(item => [
            item.shortMessage,
            item.message,
            item.reason,
            item.statusText
        ]
            .filter(Boolean)
            .join(" ")
        )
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
        "http 408",
        "http 425",
        "http 429",
        "http 500",
        "http 502",
        "http 503",
        "http 504",
        "status code 408",
        "status code 429",
        "status code 500",
        "status code 502",
        "status code 503",
        "status code 504"

    ];

    return retryableMessages.some(pattern =>
        combinedMessage.includes(pattern)
    );

}


// ============================================================
// 10. PROVIDER HEALTH STATE
// ============================================================

function markProviderHealthy(index) {

    const state = healthStates[index];

    state.healthy = true;
    state.checkedAt = Date.now();
    state.failures = 0;
    state.cooldownUntil = 0;

}


function markProviderFailed(index) {

    const state = healthStates[index];

    state.healthy = false;
    state.checkedAt = Date.now();
    state.failures += 1;

    if (state.failures >= FAILURE_THRESHOLD) {

        state.cooldownUntil =
            Date.now() + COOLDOWN_PERIOD;

    }

}


// ============================================================
// 11. GET ACTIVE RPC PROVIDER
// ============================================================

export function getProvider() {

    return providers[activeProviderIndex].provider;

}


// ============================================================
// 12. GET ACTIVE RPC INFORMATION
// ============================================================

export function getActiveRPC() {

    const endpoint = providers[activeProviderIndex];

    return {
        name: endpoint.name,
        url: endpoint.url,
        priority: endpoint.priority,
        index: activeProviderIndex
    };

}


// ============================================================
// 13. GET ALL RPC ENDPOINTS
// ============================================================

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
            cooldownUntil: health.cooldownUntil
        };

    });

}


// ============================================================
// 14. SET ACTIVE RPC PROVIDER
// ============================================================

function setActiveProvider(
    index,
    requestId = null
) {

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= providers.length
    ) {
        throw new Error(
            "Invalid RPC provider index."
        );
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
            `[JosJis RPC] Active: ${providers[index].name}`
        );

    }

    return true;

}


// ============================================================
// 15. CHECK SINGLE RPC PROVIDER
// ============================================================

async function checkProvider(
    index,
    force = false
) {

    const endpoint = providers[index];

    if (!endpoint) {
        return false;
    }

    const state = healthStates[index];
    const now = Date.now();

    if (
        !force &&
        state.cooldownUntil > now
    ) {
        return false;
    }

    if (
        !force &&
        state.healthy === true &&
        now - state.checkedAt < HEALTH_CHECK_INTERVAL
    ) {
        return true;
    }

    try {

        const remoteChainId = await withTimeout(

            endpoint.provider.send(
                "eth_chainId",
                []
            )

        );

        const actualChainId = Number(
            BigInt(remoteChainId)
        );

        if (actualChainId !== CHAIN_ID) {

            throw new Error(
                `Incorrect network. Expected ${CHAIN_ID}, received ${actualChainId}.`
            );

        }

        await withTimeout(
            endpoint.provider.getBlockNumber()
        );

        markProviderHealthy(index);

        return true;

    } catch (error) {

        markProviderFailed(index);

        console.warn(
            `[JosJis RPC] ${endpoint.name} health check failed:`,
            error.message
        );

        return false;

    }

}


// ============================================================
// 16. CHECK ALL RPC ENDPOINTS
// ============================================================

export async function checkRPC() {

    if (checkingPromise) {
        return checkingPromise;
    }

    const requestId = ++nextRequestId;
    const startingIndex = activeProviderIndex;

    checkingPromise = (async () => {

        for (
            let i = 0;
            i < providers.length;
            i++
        ) {

            const index =
                (startingIndex + i) % providers.length;

            const available = await checkProvider(
                index,
                true
            );

            if (available) {

                setActiveProvider(
                    index,
                    requestId
                );

                return true;

            }

        }

        console.error(
            "[JosJis RPC] All RPC endpoints unavailable."
        );

        return false;

    })();

    try {

        return await checkingPromise;

    } finally {

        checkingPromise = null;

    }

}


// ============================================================
// 17. GET HEALTHY RPC PROVIDER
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
        "[JosJis RPC] Active RPC unavailable. Trying backup endpoints..."
    );

    const connected = await checkRPC();

    if (!connected) {

        throw new Error(
            "All Polygon RPC endpoints are unavailable."
        );

    }

    return getProvider();

}


// ============================================================
// 18. RPC REQUEST WITH AUTOMATIC FAILOVER
// ============================================================

export async function rpcRequest(callback) {

    if (typeof callback !== "function") {

        throw new TypeError(
            "RPC request callback must be a function."
        );

    }

    const requestId = ++nextRequestId;
    const startingIndex = activeProviderIndex;

    let lastError = null;

    for (
        let i = 0;
        i < providers.length;
        i++
    ) {

        const index =
            (startingIndex + i) % providers.length;

        const endpoint = providers[index];

        const totalAttempts = RETRY_ATTEMPTS + 1;

        for (
            let attempt = 0;
            attempt < totalAttempts;
            attempt++
        ) {

            try {

                const result = await withTimeout(

                    Promise.resolve().then(() =>
                        callback(endpoint.provider)
                    )

                );

                markProviderHealthy(index);

                setActiveProvider(
                    index,
                    requestId
                );

                return result;

            } catch (error) {

                lastError = error;

                console.warn(
                    `[JosJis RPC] ${endpoint.name} request failed:`,
                    error.message
                );

                if (!isRetryableRpcError(error)) {
                    throw error;
                }

                markProviderFailed(index);

                if (attempt < totalAttempts - 1) {

                    await wait(
                        RETRY_DELAY * (attempt + 1)
                    );

                }

            }

        }

        console.warn(
            `[JosJis RPC] Moving to the next endpoint.`
        );

    }

    throw lastError || new Error(
        "All Polygon RPC endpoints failed."
    );

}


// ============================================================
// 19. INITIALIZE RPC MANAGER
// ============================================================

export async function initializeRPC() {

    console.info(
        "[JosJis RPC] Initializing..."
    );

    const connected = await checkRPC();

    if (connected) {

        console.info(
            "[JosJis RPC] Connection established:",
            getActiveRPC().name
        );

    } else {

        console.error(
            "[JosJis RPC] Initialization failed."
        );

    }

    return connected;

}


// ============================================================
// 20. GET RPC HEALTH INFORMATION
// ============================================================

export function getRPCHealth() {

    return getRPCList().map(endpoint => ({
        name: endpoint.name,
        priority: endpoint.priority,
        active: endpoint.active,
        healthy: endpoint.healthy,
        failures: endpoint.failures,
        cooldownUntil: endpoint.cooldownUntil
    }));

}


// ============================================================
// 21. EXPORT RPC CONFIGURATION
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
