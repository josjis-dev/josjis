/**
 * JosJis Ecosystem
 * Module: RPC Manager
 * File: assets/js/core/rpc-manager.js
 * Network: Polygon Mainnet
 * Library: Ethers.js 6.15.0
 *
 * PURPOSE:
 * Manages public RPC connections for the JosJis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Configure multiple Polygon RPC endpoints.
 * - Initialize ethers.js JSON-RPC providers.
 * - Monitor RPC connection availability.
 * - Verify the connected blockchain network.
 * - Manage the active RPC provider.
 * - Switch to backup RPC endpoints when requests fail.
 * - Apply request timeout protection.
 * - Provide shared RPC access to other modules.
 *
 * DEPENDENCIES:
 * - ethers.js 6.15.0
 * - app-config.js
 *
 * ARCHITECTURE:
 * - Network settings are obtained from the central configuration.
 * - RPC Manager owns public read-only RPC connections.
 * - Wallet connections and transaction signing are handled
 *   by the Wallet Manager and Transaction Manager.
 *
 * IMPORTANT:
 * This module does not manage wallet connections or sign transactions.
 */

// ============================================================
// 1. IMPORT EXTERNAL LIBRARIES
// ============================================================

import {
    JsonRpcProvider
} from "https://esm.sh/ethers@6.15.0";

// ============================================================
// 2. IMPORT CENTRAL CONFIGURATION
// ============================================================

import {
    NETWORK_CONFIG
} from "../config/app-config.js";

// ============================================================
// 3. RPC MANAGER CONFIGURATION
// ============================================================

/**
 * Polygon Mainnet chain identifier.
 *
 * Source:
 * assets/js/config/app-config.js
 */
const CHAIN_ID = NETWORK_CONFIG.CHAIN_ID;

/**
 * Maximum allowed duration for an RPC operation.
 *
 * Unit: Milliseconds
 * Value: 8000 ms (8 seconds)
 */
const RPC_TIMEOUT = 8000;

// ============================================================
// 4. RPC ENDPOINT CONFIGURATION
// ============================================================

/**
 * List of available Polygon RPC endpoints.
 *
 * Endpoint order determines the initial provider priority.
 */
const RPC_ENDPOINTS = [
    {
        name: "PublicNode",
        url: "https://polygon-bor-rpc.publicnode.com"
    },
    {
        name: "dRPC",
        url: "https://polygon.drpc.org"
    },
    {
        name: "Polygon RPC",
        url: "https://polygon-rpc.com"
    }
];

// ============================================================
// 5. INITIALIZE RPC PROVIDERS
// ============================================================

/**
 * Creates an ethers.js provider for every configured endpoint.
 *
 * Each provider uses:
 * - The configured RPC endpoint URL.
 * - The central Polygon chain ID.
 * - Static network configuration.
 */
const providers = RPC_ENDPOINTS.map(endpoint => ({
    name: endpoint.name,
    url: endpoint.url,
    provider: new JsonRpcProvider(
        endpoint.url,
        CHAIN_ID,
        {
            staticNetwork: true
        }
    )
}));

// ============================================================
// 6. RPC MANAGER STATE
// ============================================================

/**
 * Stores the index of the currently active RPC provider.
 *
 * Default:
 * The first configured endpoint (PublicNode).
 */
let activeProviderIndex = 0;

/**
 * Stores an ongoing RPC health-check operation.
 *
 * Prevents multiple simultaneous checkRPC executions.
 */
let checkingPromise = null;

// ============================================================
// 7. REQUEST TIMEOUT HANDLER
// ============================================================

/**
 * Executes a Promise with a maximum allowed duration.
 *
 * @param {Promise} promise - Operation to execute.
 * @param {number} timeout - Maximum execution time in milliseconds.
 * @returns {Promise} Original result or timeout rejection.
 */
function withTimeout(promise, timeout = RPC_TIMEOUT) {
    let timer;

    return Promise.race([
        Promise.resolve(promise),

        new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(new Error("RPC request timeout"));
            }, timeout);
        })

    ]).finally(() => {
        clearTimeout(timer);
    });
}

// ============================================================
// 8. GET ACTIVE RPC PROVIDER
// ============================================================

/**
 * Returns the currently active ethers.js provider.
 *
 * @returns {JsonRpcProvider} Active RPC provider instance.
 */
export function getProvider() {
    return providers[activeProviderIndex].provider;
}

// ============================================================
// 9. GET ACTIVE RPC INFORMATION
// ============================================================

/**
 * Returns information about the currently active RPC endpoint.
 *
 * @returns {Object} Active RPC information.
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
// 10. GET ALL RPC ENDPOINTS
// ============================================================

/**
 * Returns information about all configured RPC endpoints.
 *
 * @returns {Array<Object>} List of RPC endpoint information.
 */
export function getRPCList() {
    return providers.map((endpoint, index) => ({
        name: endpoint.name,
        url: endpoint.url,
        active: index === activeProviderIndex
    }));
}

// ============================================================
// 11. SET ACTIVE RPC PROVIDER
// ============================================================

/**
 * Changes the currently active RPC provider.
 *
 * @param {number} index - Target provider index.
 * @throws {Error} If the index is outside the configured range.
 */
function setActiveProvider(index) {
    if (
        index < 0 ||
        index >= providers.length
    ) {
        throw new Error("Invalid RPC provider index");
    }

    activeProviderIndex = index;

    console.info(
        `[JosJis RPC] Active: ${providers[index].name}`
    );
}

// ============================================================
// 12. CHECK SINGLE RPC PROVIDER
// ============================================================

/**
 * Checks whether a specific RPC endpoint is operational.
 *
 * @param {number} index - Provider index to check.
 * @returns {Promise<boolean>} True if the provider is healthy.
 */
async function checkProvider(index) {
    const endpoint = providers[index];

    try {
        const network = await withTimeout(
            endpoint.provider.getNetwork()
        );

        if (Number(network.chainId) !== CHAIN_ID) {
            throw new Error("Incorrect blockchain network");
        }

        await withTimeout(
            endpoint.provider.getBlockNumber()
        );

        return true;

    } catch (error) {
        console.warn(
            `[JosJis RPC] ${endpoint.name} failed:`,
            error.message
        );

        return false;
    }
}

// ============================================================
// 13. CHECK ALL RPC ENDPOINTS
// ============================================================

/**
 * Checks the availability of configured RPC endpoints.
 *
 * @returns {Promise<boolean>} True if an available endpoint exists.
 */
export async function checkRPC() {
    if (checkingPromise) {
        return checkingPromise;
    }

    checkingPromise = (async () => {
        for (let i = 0; i < providers.length; i++) {
            const index =
                (activeProviderIndex + i) % providers.length;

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
// 14. GET HEALTHY RPC PROVIDER
// ============================================================

/**
 * Returns a verified healthy RPC provider.
 *
 * @returns {Promise<JsonRpcProvider>} Healthy RPC provider.
 * @throws {Error} If no configured RPC endpoint is available.
 */
export async function getHealthyProvider() {
    const available = await checkProvider(
        activeProviderIndex
    );

    if (available) {
        return getProvider();
    }

    console.warn(
        "[JosJis RPC] Active RPC unavailable. Trying backup..."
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
// 15. RPC REQUEST WITH AUTOMATIC FAILOVER
// ============================================================

/**
 * Executes a blockchain operation using available RPC endpoints.
 *
 * @param {Function} callback - Operation receiving an RPC provider.
 * @returns {Promise<*>} Result returned by the callback.
 *
 * The callback is retried on the next endpoint when an operation fails.
 */
export async function rpcRequest(callback) {
    let lastError = null;

    for (let i = 0; i < providers.length; i++) {
        const index =
            (activeProviderIndex + i) % providers.length;

        const endpoint = providers[index];

        try {
            const result = await withTimeout(
                Promise.resolve().then(() =>
                    callback(endpoint.provider)
                )
            );

            setActiveProvider(index);

            return result;

        } catch (error) {
            lastError = error;

            console.warn(
                `[JosJis RPC] ${endpoint.name} request failed:`,
                error.message
            );
        }
    }

    throw lastError || new Error(
        "All RPC endpoints failed."
    );
}

// ============================================================
// 16. INITIALIZE RPC MANAGER
// ============================================================

/**
 * Initializes the RPC Manager and checks network availability.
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
// 17. EXPORT RPC CONFIGURATION
// ============================================================

/**
 * Exposes the RPC Manager configuration.
 *
 * @property {number} chainId - Configured blockchain chain ID.
 * @property {number} timeout - Maximum RPC timeout in milliseconds.
 * @property {number} totalEndpoints - Number of configured endpoints.
 */
export const RPC_CONFIG = {
    chainId: CHAIN_ID,
    timeout: RPC_TIMEOUT,
    totalEndpoints: providers.length
};
