
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: DATA MANAGER
 * FILE: assets/js/core/data-manager.js
 * ============================================================
 *
 * PURPOSE:
 * Centralizes wallet, token, balance, and dashboard data
 * management for the josjis ecosystem.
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
 * - Contract Registry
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
    getTotalSupply,
    getSupportedAssetNames
} from "./token-manager.js";


// ============================================================
// 2. IMPORT WALLET MANAGER
// ============================================================

import {
    getWalletInfo
} from "./wallet-manager.js";


// ============================================================
// 3. IMPORT CONTRACT REGISTRY
// ============================================================

import {
    CONTRACTS
} from "./contract-registry.js";


// ============================================================
// 4. CENTRAL DATA STORE
// ============================================================

const dataStore = {
    wallet: null,
    balances: null,
    tokenDetails: {},
    totalSupply: {},
    lastUpdated: null
};


// ============================================================
// 5. DATA LOADING STATE
// ============================================================

let loading = false;

let walletLoadPromise = null;

let walletLoadAddress = null;

let walletRequestVersion = 0;

let cacheVersion = 0;


// ============================================================
// 6. ERROR MESSAGE HELPER
// ============================================================

function getErrorMessage(error) {

    if (
        error &&
        typeof error.message === "string"
    ) {
        return error.message;
    }

    return String(error || "Unknown error");

}


// ============================================================
// 7. WALLET ADDRESS HELPER
// ============================================================

function normalizeAddress(address) {

    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address.trim())
    ) {
        throw new Error(
            "Invalid wallet address."
        );
    }

    return address.trim().toLowerCase();

}


// ============================================================
// 8. DATA CLONE HELPER
// ============================================================

/**
 * Creates a safe copy of cached plain data.
 *
 * Preserves primitive values such as BigInt.
 *
 * @param {*} value - Original value.
 * @returns {*} Independent copy.
 */
function cloneData(value) {

    if (
        value === null ||
        typeof value !== "object"
    ) {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map(cloneData);
    }

    const output = {};

    for (const [key, item] of Object.entries(value)) {
        output[key] = cloneData(item);
    }

    return output;

}


// ============================================================
// 9. VALIDATE WALLET BALANCE DATA
// ============================================================

/**
 * Validates and normalizes wallet balance information.
 *
 * Supported assets are obtained from Token Manager.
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

    const keys = getSupportedAssetNames();

    if (
        !Array.isArray(keys) ||
        keys.length === 0
    ) {
        throw new Error(
            "No supported assets are registered."
        );
    }

    const output = {};

    for (const key of keys) {

        const balance = balances[key];

        if (!balance) {

            output[key] = {
                error: "Wallet balance data was not found."
            };

            continue;

        }

        if (
            typeof balance !== "object" ||
            Array.isArray(balance)
        ) {

            output[key] = {
                error: "Invalid wallet balance data."
            };

            continue;

        }

        if (balance.error) {

            output[key] = {
                error: getErrorMessage(balance.error)
            };

            continue;

        }

        if (
            balance.raw === undefined ||
            typeof balance.formatted !== "string"
        ) {

            output[key] = {
                error: "Incomplete wallet balance data."
            };

            continue;

        }

        output[key] = cloneData(balance);

    }

    return output;

}


// ============================================================
// 10. GET REGISTERED ERC20 TOKENS
// ============================================================

/**
 * Retrieves registered ERC20 token identifiers.
 *
 * @returns {Array<string>} Registered token names.
 */
function getRegisteredTokenNames() {

    return Object.keys(CONTRACTS).filter(tokenName => {

        return CONTRACTS[tokenName]?.type === "ERC20";

    });

}


// ============================================================
// 11. LOAD WALLET DATA
// ============================================================

/**
 * Loads wallet information and supported token balances.
 *
 * @param {string} address - Wallet address.
 * @param {Object|null} suppliedBalances - Optional existing balances.
 * @returns {Promise<Object>} Wallet and balance information.
 */
export async function loadWalletData(
    address,
    suppliedBalances = null
) {

    normalizeAddress(address);

    // --------------------------------------------------------
    // MODE 1: USE SUPPLIED BALANCES
    // --------------------------------------------------------

    if (suppliedBalances !== null) {

        const balances = validateBalances(
            suppliedBalances
        );

        walletRequestVersion++;

        walletLoadPromise = null;
        walletLoadAddress = null;
        loading = false;

        const wallet = {
            ...getWalletInfo(),
            address: address.trim()
        };

        dataStore.wallet = wallet;
        dataStore.balances = balances;
        dataStore.lastUpdated = Date.now();

        return {
            wallet: cloneData(wallet),
            balances: cloneData(balances),
            lastUpdated: dataStore.lastUpdated
        };

    }

    // --------------------------------------------------------
    // MODE 2: REUSE EXISTING REQUEST
    // --------------------------------------------------------

    if (
        walletLoadPromise &&
        walletLoadAddress === address.trim().toLowerCase()
    ) {
        return walletLoadPromise;
    }

    // --------------------------------------------------------
    // MODE 3: START A NEW WALLET REQUEST
    // --------------------------------------------------------

    const normalizedAddress = address.trim().toLowerCase();

    const requestVersion = ++walletRequestVersion;
    const currentCacheVersion = cacheVersion;

    loading = true;
    walletLoadAddress = normalizedAddress;

    const requestPromise = (async () => {

        try {

            const result = await getAllBalances(
                address.trim()
            );

            const balances = validateBalances(result);

            const wallet = {
                ...getWalletInfo(),
                address: address.trim()
            };

            const isCurrentRequest =
                requestVersion === walletRequestVersion &&
                currentCacheVersion === cacheVersion;

            if (isCurrentRequest) {

                dataStore.wallet = wallet;
                dataStore.balances = balances;
                dataStore.lastUpdated = Date.now();

            }

            return {
                wallet: cloneData(wallet),
                balances: cloneData(balances),
                lastUpdated: isCurrentRequest
                    ? dataStore.lastUpdated
                    : Date.now()
            };

        } finally {

            if (
                requestVersion === walletRequestVersion &&
                currentCacheVersion === cacheVersion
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
// 12. LOAD INDIVIDUAL TOKEN DETAILS
// ============================================================

/**
 * Retrieves and caches token metadata.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<Object>} Token metadata.
 */
export async function loadTokenDetails(tokenName) {

    const currentCacheVersion = cacheVersion;

    const details = await getTokenDetails(tokenName);

    if (currentCacheVersion === cacheVersion) {

        dataStore.tokenDetails[tokenName] =
            cloneData(details);

    }

    return details;

}


// ============================================================
// 13. LOAD INDIVIDUAL TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves and caches a token's total supply.
 *
 * @param {string} tokenName - Registered token identifier.
 * @returns {Promise<Object>} Token total supply.
 */
export async function loadTotalSupply(tokenName) {

    const currentCacheVersion = cacheVersion;

    const supply = await getTotalSupply(tokenName);

    if (currentCacheVersion === cacheVersion) {

        dataStore.totalSupply[tokenName] =
            cloneData(supply);

    }

    return supply;

}


// ============================================================
// 14. LOAD ALL TOKEN DETAILS
// ============================================================

/**
 * Retrieves metadata for all registered ERC20 tokens.
 *
 * @returns {Promise<Object>} Token metadata by token name.
 */
export async function loadAllTokenDetails() {

    const tokens = getRegisteredTokenNames();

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
                        error: getErrorMessage(
                            result.reason
                        )
                    }
            ];

        })

    );

}


// ============================================================
// 15. LOAD ALL TOKEN TOTAL SUPPLY
// ============================================================

/**
 * Retrieves total supply information for the primary token.
 *
 * @returns {Promise<Object>} Total supply results.
 */
export async function loadAllTotalSupply() {

    const tokens = ["JJS"];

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
                        error: getErrorMessage(
                            result.reason
                        )
                    }

            ];

        })

    );

}


// ============================================================
// 16. LOAD COMPLETE DASHBOARD DATA
// ============================================================

/**
 * Collects all required information for the josjis dashboard.
 *
 * @param {string} address - Connected wallet address.
 * @param {Object|null} suppliedBalances - Optional existing balances.
 * @returns {Promise<Object>} Complete dashboard data.
 */
export async function loadDashboardData(
    address,
    suppliedBalances = null
) {

    normalizeAddress(address);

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
        tokenDetailsResult,
        totalSupplyResult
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
            tokenDetailsResult.status === "fulfilled"
                ? tokenDetailsResult.value
                : {
                    error: getErrorMessage(
                        tokenDetailsResult.reason
                    )
                },

        totalSupply:
            totalSupplyResult.status === "fulfilled"
                ? totalSupplyResult.value
                : {
                    error: getErrorMessage(
                        totalSupplyResult.reason
                    )
                },

        lastUpdated: walletResult.lastUpdated

    };

}


// ============================================================
// 17. GET COMPLETE CACHED DATA
// ============================================================

/**
 * Returns an independent copy of the in-memory data store.
 *
 * @returns {Object} Current cached application data.
 */
export function getCachedData() {

    return cloneData(dataStore);

}


// ============================================================
// 18. GET CACHED WALLET BALANCES
// ============================================================

/**
 * Returns an independent copy of cached wallet balances.
 *
 * @returns {Object|null} Cached balance information.
 */
export function getCachedBalances() {

    return cloneData(dataStore.balances);

}


// ============================================================
// 19. CLEAR DATA CACHE
// ============================================================

/**
 * Clears all cached wallet and token information.
 *
 * Invalidates active requests so their results cannot
 * overwrite the cleared cache.
 */
export function clearDataCache() {

    cacheVersion++;

    walletRequestVersion++;

    walletLoadPromise = null;

    walletLoadAddress = null;

    loading = false;

    dataStore.wallet = null;

    dataStore.balances = null;

    dataStore.tokenDetails = {};

    dataStore.totalSupply = {};

    dataStore.lastUpdated = null;

}


// ============================================================
// 20. GET DATA LOADING STATUS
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
// 21. GET LAST DATA UPDATE TIMESTAMP
// ============================================================

/**
 * Returns the latest successful wallet data update timestamp.
 *
 * @returns {number|null} Timestamp in milliseconds.
 */
export function getLastUpdated() {

    return dataStore.lastUpdated;

}
