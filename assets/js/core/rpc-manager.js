
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: RPC MANAGER
 * FILE: assets/js/core/rpc-manager.js
 * NETWORK: Polygon Mainnet
 * LIBRARY: Ethers.js (Centralized Version)
 * ============================================================
 *
 * PURPOSE:
 * Manages public read-only RPC connections for the JosJis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Load Ethers.js from the centralized dependency configuration.
 * - Configure multiple Polygon RPC endpoints.
 * - Initialize shared ethers.js providers.
 * - Verify RPC endpoint availability and network identity.
 * - Manage the active RPC provider.
 * - Automatically fail over to backup endpoints.
 * - Apply transport and operation timeout protection.
 * - Handle concurrent RPC requests safely.
 *
 * ARCHITECTURE:
 * - Network settings come from config/app-config.json.
 * - Dependency versions come from config/app-config.json.
 * - RPC Manager owns public read-only providers.
 * - Wallet connections and transaction signing belong
 *   to Wallet Manager and Transaction Manager.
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
const RPC_TIMEOUT = Number(RPC_CONFIG_DATA.timeout);

if (!Number.isInteger(CHAIN_ID) || CHAIN_ID <= 0) {
    throw new Error(
        "Invalid blockchain chain ID in app-config.json."
    );
}

if (
    !Number.isFinite(RPC_TIMEOUT) ||
    RPC_TIMEOUT <= 0
) {
    throw new Error(
        "Invalid RPC timeout in app-config.json."
    );
}


// ============================================================
// 4. RPC ENDPOINT CONFIGURATION
// ============================================================

/**
 * Loads enabled RPC endpoints from the central configuration.
 *
 * Endpoint order determines failover priority.
 */
const RPC_ENDPOINTS = Object.freeze(

    RPC_CONFIG_DATA.endpoints

        .filter(endpoint =>
            endpoint.enabled === true
        )

        .map(endpoint => {

            if (
                typeof endpoint.name !== "string" ||
                typeof endpoint.url !== "string" ||
                !endpoint.url.startsWith("https://")
            ) {
                throw new Error(
                    "Invalid RPC endpoint configuration."
                );
            }

            return Object.freeze({
                name: endpoint.name,
                url: endpoint.url
            });

        })

);

if (RPC_ENDPOINTS.length === 0) {
    throw new Error(
        "No enabled RPC endpoints are configured."
    );
}


// ============================================================
// 5. INITIALIZE RPC PROVIDERS
// ============================================================

/**
 * Creates one shared provider for each configured endpoint.
 *
 * FetchRequest.timeout protects the underlying HTTP transport.
 * staticNetwork avoids unnecessary network detection requests.
 */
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


// ============================================================
// 7. OPERATION TIMEOUT HANDLER
// ============================================================

/**
 * Applies a maximum execution time to an asynchronous operation.
 *
 * The underlying HTTP transport has its own timeout configured
 * through FetchRequest.
 *
 * IMPORTANT:
 * Promise.race does not cancel an already-running operation.
 * FetchRequest.timeout remains responsible for transport timeout.
 *
 * @param {Promise} promise - Operation to execute.
 * @param {number} timeout - Maximum duration in milliseconds.
 * @returns {Promise<*>} Operation result.
 */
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
// 8. ERROR CLASSIFICATION
// ============================================================

/**
 * Extracts nested error information from Ethers.js errors.
 *
 * Ethers may wrap HTTP and JSON-RPC errors inside:
 * - error.error
 * - error.info.error
 * - error.cause
 * - error.response
 *
 * @param {Error} error - Original error.
 * @returns {Array<object>} Extracted error objects.
 */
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


/**
 * Determines whether an error is caused by an RPC failure.
 *
 * Contract reverts, invalid arguments, and application errors
 * are not retried unnecessarily.
 *
 * HTTP transport failures and temporary server errors can
 * trigger automatic endpoint failover.
 *
 * @param {Error} error - Error returned by an RPC operation.
 * @returns {boolean} True when another endpoint should be tried.
 */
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

    // Contract and application errors must not trigger failover.
    if (
        details.some(item =>
            nonRetryableCodes.has(item.code)
        )
    ) {
        return false;
    }

    // Recognized network and transport errors can trigger failover.
    if (
        details.some(item =>
            retryableCodes.has(item.code)
        )
    ) {
        return true;
    }

    // Detect HTTP response status codes.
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

    // Inspect error messages from the original and nested errors.
    const combinedMessage = details
        .map(item => {

            return [
                item.shortMessage,
                item.message,
                item.reason,
                item.statusText
            ]
                .filter(Boolean)
                .join(" ");

        })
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
// 9. GET ACTIVE RPC PROVIDER
// ============================================================

/**
 * Returns the currently active ethers.js provider.
 *
 * @returns {JsonRpcProvider} Active RPC provider.
 */
export function getProvider() {

    return providers[activeProviderIndex].provider;

}


// ============================================================
// 10. GET ACTIVE RPC INFORMATION
// ============================================================

/**
 * Returns information about the active RPC endpoint.
 *
 * @returns {object} Active endpoint information.
 */
export function getActiveRPC() {

    const endpoint = providers[activeProviderIndex];

    return {
        name: endpoint.name,
        url: endpoint.url,
        index: activeProviderIndex
    };

}


// ============================================================
// 11. GET ALL RPC ENDPOINTS
// ============================================================

/**
 * Returns information about all configured endpoints.
 *
 * @returns {Array<object>} RPC endpoint information.
 */
export function getRPCList() {

    return providers.map((endpoint, index) => ({

        name: endpoint.name,
        url: endpoint.url,
        active: index === activeProviderIndex

    }));

}


// ============================================================
// 12. SET ACTIVE RPC PROVIDER
// ============================================================

/**
 * Changes the active RPC provider.
 *
 * Request identifiers prevent older concurrent requests
 * from overwriting a newer successful provider selection.
 *
 * @param {number} index - Target provider index.
 * @param {number|null} requestId - Optional request identifier.
 */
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
        return;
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

}


// ============================================================
// 13. CHECK SINGLE RPC PROVIDER
// ============================================================

/**
 * Checks whether an RPC endpoint is operational.
 *
 * The actual remote chain ID is retrieved using eth_chainId.
 *
 * @param {number} index - Provider index.
 * @returns {Promise<boolean>} Endpoint health status.
 */
async function checkProvider(index) {

    const endpoint = providers[index];

    if (!endpoint) {
        return false;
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

        return true;

    } catch (error) {

        console.warn(
            `[JosJis RPC] ${endpoint.name} health check failed:`,
            error.message
        );

        return false;

    }

}


// ============================================================
// 14. CHECK ALL RPC ENDPOINTS
// ============================================================

/**
 * Checks configured endpoints sequentially.
 *
 * Concurrent health checks share the same running operation.
 *
 * @returns {Promise<boolean>} True if an endpoint is available.
 */
export async function checkRPC() {

    if (checkingPromise) {
        return checkingPromise;
    }

    const startingIndex = activeProviderIndex;

    checkingPromise = (async () => {

        for (
            let i = 0;
            i < providers.length;
            i++
        ) {

            const index =
                (startingIndex + i) % providers.length;

            const available = await checkProvider(index);

            if (available) {

                setActiveProvider(index);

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
// 15. GET HEALTHY RPC PROVIDER
// ============================================================

/**
 * Returns a verified healthy RPC provider.
 *
 * @returns {Promise<JsonRpcProvider>} Healthy provider.
 * @throws {Error} If all endpoints are unavailable.
 */
export async function getHealthyProvider() {

    const currentIndex = activeProviderIndex;

    const available = await checkProvider(currentIndex);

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
// 16. RPC REQUEST WITH AUTOMATIC FAILOVER
// ============================================================

/**
 * Executes a read operation using available RPC endpoints.
 *
 * Each endpoint receives an independent operation timeout.
 *
 * Retryable transport and server errors trigger failover.
 * Contract and application errors are immediately propagated.
 *
 * @param {Function} callback - Operation receiving an RPC provider.
 * @returns {Promise<*>} Operation result.
 */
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

        try {

            const result = await withTimeout(

                Promise.resolve().then(() =>
                    callback(endpoint.provider)
                )

            );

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

            console.warn(
                `[JosJis RPC] Retrying with another endpoint...`
            );

        }

    }

    throw lastError || new Error(
        "All Polygon RPC endpoints failed."
    );

}


// ============================================================
// 17. INITIALIZE RPC MANAGER
// ============================================================

/**
 * Initializes the RPC Manager.
 *
 * @returns {Promise<boolean>} Initialization status.
 */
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
// 18. EXPORT RPC CONFIGURATION
// ============================================================

/**
 * Exposes the RPC Manager configuration.
 */
export const RPC_CONFIG = Object.freeze({

    chainId: CHAIN_ID,

    timeout: RPC_TIMEOUT,

    totalEndpoints: providers.length,

    ethersVersion:
        APP_CONFIG.dependencies?.ethers?.version ?? "unknown"

});
