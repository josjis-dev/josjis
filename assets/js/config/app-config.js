
/**
 * JosJis Ecosystem
 * Module: Application Configuration
 * File: assets/js/config/app-config.js
 * Network: Polygon Mainnet
 *
 * PURPOSE:
 * Provides a centralized source of configuration for the
 * entire JosJis website and its integrated modules.
 *
 * RESPONSIBILITIES:
 * - Define blockchain network information.
 * - Store public smart contract addresses.
 * - Store supported token information.
 * - Define application-wide blockchain settings.
 * - Provide consistent configuration across all modules.
 *
 * ARCHITECTURE:
 * This module acts as the primary configuration source.
 * Other modules should import configuration from this file
 * instead of defining duplicate contract addresses.
 *
 * SECURITY:
 * All values in this file are public configuration data.
 * Never store private keys, seed phrases, or API secrets here.
 */

// ============================================================
// NETWORK CONFIGURATION
// ============================================================

export const NETWORK_CONFIG = Object.freeze({
    NAME: "Polygon Mainnet",
    CHAIN_ID: 137,
    CHAIN_HEX: "0x89",

    NATIVE_CURRENCY: Object.freeze({
        NAME: "POL",
        SYMBOL: "POL",
        DECIMALS: 18
    }),

    EXPLORER_URL: "https://polygonscan.com",
    RPC_NETWORK: "polygon"
});


// ============================================================
// SMART CONTRACT ADDRESSES
// ============================================================

export const CONTRACT_ADDRESSES = Object.freeze({
    JJS_TOKEN: "0x52C8Ff13ada1431376b3E77E8219b644805122dF",

    JJS_STAKING: "0x9b196084F6650bf5A1f38d2Abc0f93358Dc31382",

    JJS_LOCKER: null,

    JJS_LIQUIDITY: null
});


// ============================================================
// TOKEN CONFIGURATION
// ============================================================

export const TOKEN_CONFIG = Object.freeze({
    JJS: Object.freeze({
        NAME: "JosJis",
        SYMBOL: "JJS",
        ADDRESS: CONTRACT_ADDRESSES.JJS_TOKEN,
        DECIMALS: 18
    }),

    USDT0: Object.freeze({
        NAME: "Tether USD",
        SYMBOL: "USDT0",
        ADDRESS: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
        DECIMALS: 6
    })
});


// ============================================================
// APPLICATION CONFIGURATION
// ============================================================

export const APP_SETTINGS = Object.freeze({
    NAME: "JosJis",
    VERSION: "1.0.0",

    ENVIRONMENT: "production",

    DEFAULT_CHAIN_ID: NETWORK_CONFIG.CHAIN_ID,

    TOKEN_SYMBOL: TOKEN_CONFIG.JJS.SYMBOL,

    EXPLORER_URL: NETWORK_CONFIG.EXPLORER_URL
});


// ============================================================
// COMPLETE APPLICATION CONFIGURATION
// ============================================================

export const APP_CONFIG = Object.freeze({
    NETWORK: NETWORK_CONFIG,
    CONTRACTS: CONTRACT_ADDRESSES,
    TOKENS: TOKEN_CONFIG,
    SETTINGS: APP_SETTINGS
});


// ============================================================
// CONFIGURATION HELPERS
// ============================================================

/**
 * Returns a registered contract address by its key.
 *
 * @param {string} contractName - Contract configuration key.
 * @returns {string|null} Registered contract address.
 */
export function getContractAddress(contractName) {
    return CONTRACT_ADDRESSES[contractName] ?? null;
}


/**
 * Returns token configuration by its symbol.
 *
 * @param {string} symbol - Token symbol.
 * @returns {object|null} Token configuration.
 */
export function getTokenConfig(symbol) {
    return TOKEN_CONFIG[symbol.toUpperCase()] ?? null;
}


/**
 * Checks whether a contract address is configured.
 *
 * @param {string} contractName - Contract configuration key.
 * @returns {boolean} True when an address is configured.
 */
export function hasContractAddress(contractName) {
    return Boolean(getContractAddress(contractName));
}
