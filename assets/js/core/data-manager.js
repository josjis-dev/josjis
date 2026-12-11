
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: DATA MANAGER
 * FILE: assets/js/core/data-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Centralizes wallet, token, balance, and dashboard data
 * management for the JosJis ecosystem.
 *
 * RESPONSIBILITIES:
 * - Retrieve wallet information.
 * - Load wallet token balances.
 * - Validate balance data.
 * - Prevent duplicate wallet balance requests.
 * - Protect cached data against stale requests.
 * - Cache wallet and token information.
 * - Retrieve token metadata and total supply.
 * - Collect dashboard information.
 * - Manage loading status and cache cleanup.
 *
 * DATA SOURCES:
 * - Token Manager
 * - Wallet Manager
 *
 * IMPORTANT:
 * This module does not communicate directly with blockchain RPC.
 * All blockchain reads are delegated to Token Manager.
 */

// ============================================================
// 1. IMPORT TOKEN MANAGER
// ============================================================

import {
    getAllBalances,
    getTokenDetails,
    getTotalSupply
} from "./token-manager.js";


// ============================================================
// 2. IMPORT WALLET MANAGER
// ============================================================

import {
    getWalletInfo
} from "./wallet-manager.js";


// ============================================================
// 3. CENTRAL DATA STORE
// ============================================================

/**
 * Stores the latest wallet and token information in memory.
 *
 * Data exists only during the current page session.
 */
const dataStore = {
    wallet: null,
    balances: null,
    tokenDetails: {},
    totalSupply: {},
    lastUpdated: null
};


// ============================================================
// 4. DATA LOADING STATE
// ============================================================

let loading = false;

let walletLoadPromise = null;

let walletLoadAddress = null;

/**
 * Tracks the latest wallet data request.
 *
 * Older requests cannot overwrite data created by newer requests.
 */
let walletRequestVersion = 0;


// ============================================================
// 5. ERROR MESSAGE HELPER
// ============================================================

/**
 * Extracts a readable message from an error value.
 *
 * @param {*} error - Original error.
 * @returns {string} Readable error message.
 */
function getErrorMessage(error) {

    if (error?.message) {
        return error.message;
    }

    return String(error || "Unknown error");

}


// ============================================================
// 6. WALLET ADDRESS HELPER
// ============================================================

/**
 * Normalizes a wallet address for comparisons.
 *
 * @param {string} address - Wallet address.
 * @returns {string} Normalized address.
 */
function normalizeAddress(address) {

    return String(address).trim().toLowerCase();

}


// ============================================================
// 7. VALIDATE WALLET BALANCE DATA
// ============================================================

/**
 * Validates and normalizes wallet balance information.
 *
 * @param {Object} balances - Raw balance information.
 * @returns {Object} Validated balance information.
 */
function validateBalances(balances) {

    if (
        !balances ||
        typeof balances !== "object" ||
        Array.isArray(balances)
    ) {

        throw new Error(
            "Wallet balance data is unavailable."
        );

    }

    const keys = [
        "JJS",
        "POL",
        "USDT0"
    ];

    const output = {};

    for (const key of keys) {

        const balance = balances[key];

        if (!balance) {

            output[key] = {
                error: "Wallet balance data was not found."
            };

            continue;

        }

        if (balance.error) {

            output[key] = {
                error: getErrorMessage(balance.error)
            };

            continue;

        }

        output[key] = balance;

    }

    return output;

}


// ============================================================
// 8. LOAD WALLET DATA
// ============================================================

/**
 * Loads wallet information and supported token balances.
 *
 * @param {string} address - Wallet address.
 * @param {Object|null} suppliedBalances - Optional existing balances.
 * @returns {Promise<Object>} Wallet and balance information.
 *
 * FEATURES:
 * - Supports externally supplied balances.
 * - Prevents duplicate requests for the same wallet.
 * - Protects the cache against outdated requests.
 * - Maintains loading state for the latest request.
 */
export async function loadWalletData(
    address,
    suppliedBalances = null
) {

    if (
        typeof address !== "string" ||
        !address.trim()
    ) {

        throw new Error(
            "Wallet address is unavailable."
        );

    }

    const normalizedAddress = normalizeAddress(address);

    // --------------------------------------------------------
    // MODE 1: USE SUPPLIED BALANCES
    // --------------------------------------------------------

    if (suppliedBalances !== null) {

        const balances = validateBalances(
            suppliedBalances
        );

        // Invalidate any older wallet loading operation.
        walletRequestVersion++;

        walletLoadPromise = null;
        walletLoadAddress = null;
        loading = false;

        // Update wallet information.
        dataStore.wallet = {
            ...getWalletInfo(),
            address
        };

        // Update cached balances.
        dataStore.balances = balances;

        // Record successful update time.
        dataStore.lastUpdated = Date.now();

        return {
            wallet: dataStore.wallet,
            balances: dataStore.balances,
            lastUpdated: dataStore.lastUpdated
        };

    }

    // --------------------------------------------------------
    // MODE 2: REUSE EXISTING REQUEST
    // --------------------------------------------------------

    if (
        walletLoadPromise &&
        walletLoadAddress === normalizedAddress
    ) {

        return walletLoadPromise;

    }

    // --------------------------------------------------------
    // MODE 3: START A NEW WALLET REQUEST
    // --------------------------------------------------------

    const requestVersion = ++walletRequestVersion;

    loading = true;

    walletLoadAddress = normalizedAddress;

    const requestPromise = (async () => {

        try {

            // Retrieve balances through Token Manager.
            const result = await getAllBalances(address);

            // Validate returned balance information.
            const balances = validateBalances(result);

            const wallet = {
                ...getWalletInfo(),
                address
            };

            /**
             * Only the latest request may update the cache.
             *
             * This prevents an older wallet request from
             * overwriting data belonging to a newer wallet.
             */
            if (
                requestVersion === walletRequestVersion
            ) {

                dataStore.wallet = wallet;

                dataStore.balances = balances;

                dataStore.lastUpdated = Date.now();

            }

            // Return the result to the original caller.
            return {
                wallet,
                balances,
                lastUpdated:
                    requestVersion === walletRequestVersion
                        ? dataStore.lastUpdated
                        : Date.now()
            };

        } finally {

            /**
             * Only the active request may reset loading state.
             *
             * Older requests must not clear the state of
             * a newer wallet loading operation.
             */
            if (
                requestVersion === walletRequestVersion
            ) {

                loading = false;

                walletLoadPromise = null;

                walletLoadAddress = null;

            }

        }

    })();

    walletLoadPromise = requestPromise;

    return requestPromise;

}


// ============================================================
// 9. LOAD INDIVIDUAL TOKEN DETAILS
// ============================================================

/**
 * Retrieves and caches token metadata.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<Object>} Token metadata.
 */
export async function loadTokenDetails(tokenName) {

    const details = await getTokenDetails(tokenName);

    dataStore.tokenDetails[tokenName] = details;

    return details;

}


// ============================================================
// 10. LOAD INDIVIDUAL TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves and caches a token's total supply.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<*>} Token total supply.
 */
export async function loadTotalSupply(tokenName) {

    const supply = await getTotalSupply(tokenName);

    dataStore.totalSupply[tokenName] = supply;

    return supply;

}


// ============================================================
// 11. LOAD ALL TOKEN DETAILS
// ============================================================

/**
 * Retrieves metadata for all configured dashboard tokens.
 *
 * @returns {Promise<Object>} Token metadata by token name.
 */
export async function loadAllTokenDetails() {

    const tokens = [
        "JJS",
        "USDT0"
    ];

    const results = await Promise.allSettled(

        tokens.map(token =>
            loadTokenDetails(token)
        )

    );

    return Object.fromEntries(

        tokens.map((token, index) => {

            const result = results[index];

            return [
                token,
                result.status === "fulfilled"
                    ? result.value
                    : {
                        error: getErrorMessage(result.reason)
                    }
            ];

        })

    );

}


// ============================================================
// 12. LOAD ALL TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves total supply information for configured tokens.
 *
 * @returns {Promise<Object>} Total supply results.
 */
export async function loadAllTotalSupply() {

    const tokens = [
        "JJS"
    ];

    const results = await Promise.allSettled(

        tokens.map(token =>
            loadTotalSupply(token)
        )

    );

    return Object.fromEntries(

        tokens.map((token, index) => {

            const result = results[index];

            return [
                token,
                result.status === "fulfilled"
                    ? result.value
                    : {
                        error: getErrorMessage(result.reason)
                    }
            ];

        })

    );

}


// ============================================================
// 13. LOAD COMPLETE DASHBOARD DATA
// ============================================================

/**
 * Collects all required information for the JosJis dashboard.
 *
 * @param {string} address - Connected wallet address.
 * @param {Object|null} suppliedBalances - Optional existing balances.
 * @returns {Promise<Object>} Complete dashboard data.
 */
export async function loadDashboardData(
    address,
    suppliedBalances = null
) {

    if (
        typeof address !== "string" ||
        !address.trim()
    ) {

        throw new Error(
            "Wallet address is unavailable."
        );

    }

    let walletResult;

    // --------------------------------------------------------
    // STEP 1: LOAD WALLET INFORMATION AND BALANCES
    // --------------------------------------------------------

    try {

        walletResult = await loadWalletData(
            address,
            suppliedBalances
        );

    } catch (error) {

        return {

            wallet: {
                error: getErrorMessage(error)
            },

            balances: null,

            tokenDetails: {},

            totalSupply: {},

            lastUpdated: dataStore.lastUpdated

        };

    }

    // --------------------------------------------------------
    // STEP 2: LOAD TOKEN INFORMATION
    // --------------------------------------------------------

    const [
        tokenDetails,
        totalSupply
    ] = await Promise.allSettled([

        loadAllTokenDetails(),

        loadAllTotalSupply()

    ]);

    // --------------------------------------------------------
    // STEP 3: RETURN DASHBOARD DATA
    // --------------------------------------------------------

    return {

        wallet: walletResult.wallet,

        balances: walletResult.balances,

        tokenDetails:
            tokenDetails.status === "fulfilled"
                ? tokenDetails.value
                : {
                    error: getErrorMessage(
                        tokenDetails.reason
                    )
                },

        totalSupply:
            totalSupply.status === "fulfilled"
                ? totalSupply.value
                : {
                    error: getErrorMessage(
                        totalSupply.reason
                    )
                },

        lastUpdated: walletResult.lastUpdated

    };

}


// ============================================================
// 14. GET COMPLETE CACHED DATA
// ============================================================

/**
 * Returns the complete in-memory data store.
 *
 * @returns {Object} Current cached application data.
 *
 * NOTE:
 * Returns the original dataStore object.
 */
export function getCachedData() {

    return dataStore;

}


// ============================================================
// 15. GET CACHED WALLET BALANCES
// ============================================================

/**
 * Returns the currently cached wallet balances.
 *
 * @returns {Object|null} Cached balance information.
 */
export function getCachedBalances() {

    return dataStore.balances;

}


// ============================================================
// 16. CLEAR DATA CACHE
// ============================================================

/**
 * Clears all cached wallet and token information.
 *
 * Invalidates any active wallet request so that its
 * eventual result cannot overwrite the cleared cache.
 */
export function clearDataCache() {

    // Invalidate any previous wallet request.
    walletRequestVersion++;

    // Reset wallet request state.
    walletLoadPromise = null;

    walletLoadAddress = null;

    loading = false;

    // Clear cached application data.
    dataStore.wallet = null;

    dataStore.balances = null;

    dataStore.tokenDetails = {};

    dataStore.totalSupply = {};

    dataStore.lastUpdated = null;

}


// ============================================================
// 17. GET DATA LOADING STATUS
// ============================================================

/**
 * Returns the current wallet data loading status.
 *
 * @returns {boolean} True while wallet data is loading.
 */
export function isDataLoading() {

    return loading;

}


// ============================================================
// 18. GET LAST DATA UPDATE TIMESTAMP
// ============================================================

/**
 * Returns the latest successful wallet data update timestamp.
 *
 * @returns {number|null} Timestamp in milliseconds.
 */
export function getLastUpdated() {

    return dataStore.lastUpdated;

}
