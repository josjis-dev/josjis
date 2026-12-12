
/**
 * JosJis Ecosystem
 * Module: Application Configuration
 * File: assets/js/config/app-config.js
 * Network: Polygon Mainnet
 *
 * PURPOSE:
 * Provides centralized configuration for the JosJis website.
 *
 * RESPONSIBILITIES:
 * - Define blockchain network information.
 * - Store public smart contract addresses.
 * - Store supported token information.
 * - Store Uniswap V4 liquidity configuration.
 * - Define application-wide settings.
 *
 * SECURITY:
 * Only public configuration data belongs in this file.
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
// UNISWAP V4 LIQUIDITY CONFIGURATION
// ============================================================

export const LIQUIDITY_CONFIG = Object.freeze({

    NETWORK_CHAIN_ID: NETWORK_CONFIG.CHAIN_ID,

    POOL_MANAGER:
        "0x67366782805870060151383f4bbff9dab53e5cd6",

    RESERVES_LENS:
        "0x0000001b173C3bbF3984D417d8614E3eed34865B",

    EXPECTED_POOL_ID:
        "0x7bbe48850b54f72c3356f62ef1f2f9edde13d317649c46d6aa94a45c4b89a6aa",

    REFRESH_INTERVAL: 60000,

    POOL_KEY: Object.freeze({

        currency0: TOKEN_CONFIG.JJS.ADDRESS,

        currency1: TOKEN_CONFIG.USDT0.ADDRESS,

        fee: 2500,

        tickSpacing: 25,

        hooks: "0x0000000000000000000000000000000000000000"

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

    LIQUIDITY: LIQUIDITY_CONFIG,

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
