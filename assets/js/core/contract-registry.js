
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CONTRACT REGISTRY
 * FILE: assets/js/core/contract-registry.js
 * NETWORK: Polygon Mainnet
 * ============================================================
 *
 * PURPOSE:
 * Provides centralized blockchain network, token,
 * liquidity contract, and ABI information.
 *
 * RESPONSIBILITIES:
 * - Load configuration from the central configuration loader.
 * - Register supported ERC-20 tokens.
 * - Register Uniswap V4 liquidity configuration.
 * - Store smart contract ABI definitions.
 * - Provide contract lookup helpers.
 * - Generate blockchain explorer URLs.
 * - Validate registered contract addresses.
 *
 * NOTE:
 * This module stores metadata and ABI definitions.
 * It does not execute blockchain transactions.
 *
 * CONFIGURATION SOURCE:
 * config/app-config.json
 * config/config-loader.js
 */

// ============================================================
// 1. CENTRAL CONFIGURATION
// ============================================================

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

// Wait until the central configuration is loaded.
await configReady;

// Retrieve the application configuration.
const APP_CONFIG = getConfig();


// ============================================================
// 2. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;

export const NETWORK = Object.freeze({

    NAME: NETWORK_CONFIG.name,

    CHAIN_ID: NETWORK_CONFIG.chainId,

    SYMBOL: NETWORK_CONFIG.nativeCurrency.symbol,

    EXPLORER: NETWORK_CONFIG.explorer.baseUrl

});


// ============================================================
// 3. TOKEN CONTRACT REGISTRY
// ============================================================

const TOKEN_CONFIG = APP_CONFIG.tokens;

export const CONTRACTS = Object.freeze({

    JJS: Object.freeze({

        name: TOKEN_CONFIG.JJS.name,

        symbol: TOKEN_CONFIG.JJS.symbol,

        address: TOKEN_CONFIG.JJS.address,

        decimals: TOKEN_CONFIG.JJS.decimals,

        type: TOKEN_CONFIG.JJS.standard,

        description: "Official JosJis Token"

    }),

    USDT0: Object.freeze({

        name: TOKEN_CONFIG.USDT0.name,

        symbol: TOKEN_CONFIG.USDT0.symbol,

        address: TOKEN_CONFIG.USDT0.address,

        decimals: TOKEN_CONFIG.USDT0.decimals,

        type: TOKEN_CONFIG.USDT0.standard,

        description: "USDT on Polygon"

    })

});


// ============================================================
// 4. LIQUIDITY CONFIGURATION
// ============================================================

const LIQUIDITY_CONFIG = APP_CONFIG.liquidity;

/**
 * Centralized Uniswap V4 pool configuration.
 *
 * Addresses and pool parameters are loaded from app-config.json.
 * The pool key retains the original currency ordering.
 */
export const LIQUIDITY = Object.freeze({

    NETWORK_CHAIN_ID:
        LIQUIDITY_CONFIG.chainId,

    POOL_MANAGER:
        LIQUIDITY_CONFIG.poolManager,

    RESERVES_LENS:
        LIQUIDITY_CONFIG.reservesLens,

    EXPECTED_POOL_ID:
        LIQUIDITY_CONFIG.expectedPoolId,

    REFRESH_INTERVAL:
        LIQUIDITY_CONFIG.refreshInterval,

    POOL_KEY: Object.freeze({

        currency0: LIQUIDITY_CONFIG.poolKey.currency0,

        currency1: LIQUIDITY_CONFIG.poolKey.currency1,

        fee: LIQUIDITY_CONFIG.poolKey.fee,

        tickSpacing: LIQUIDITY_CONFIG.poolKey.tickSpacing,

        hooks: LIQUIDITY_CONFIG.poolKey.hooks

    })

});


// ============================================================
// 5. NATIVE TOKEN CONFIGURATION
// ============================================================

const NATIVE_TOKEN_CONFIG = TOKEN_CONFIG.POL;

export const NATIVE_TOKEN = Object.freeze({

    name: NATIVE_TOKEN_CONFIG.name,

    symbol: NETWORK.SYMBOL,

    decimals: NATIVE_TOKEN_CONFIG.decimals,

    type: NATIVE_TOKEN_CONFIG.standard

});


// ============================================================
// 6. SMART CONTRACT ABI REGISTRY
// ============================================================

/**
 * ABI definitions remain in JavaScript.
 *
 * ABI data is intentionally not stored in app-config.json.
 */
export const ABIS = Object.freeze({

    ERC20: Object.freeze([

        "function name() view returns (string)",

        "function symbol() view returns (string)",

        "function decimals() view returns (uint8)",

        "function totalSupply() view returns (uint256)",

        "function balanceOf(address account) view returns (uint256)",

        "function transfer(address to, uint256 amount) returns (bool)",

        "function allowance(address owner, address spender) view returns (uint256)",

        "function approve(address spender, uint256 amount) returns (bool)",

        "function transferFrom(address from, address to, uint256 amount) returns (bool)"

    ]),

    UNISWAP_V4_RESERVES_LENS: Object.freeze([

        "function getPoolTVL(address poolManager, (address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) key) view returns ((uint256 coreAmount0,uint256 coreAmount1,uint256 hookReserves0,uint256 hookReserves1,uint256 hookEffective0,uint256 hookEffective1,uint160 sqrtPriceX96,int24 tick,uint128 activeLiquidity,uint256 blockNumber,address statsProvider,uint16 hookPermissions,bool hasCustomAccounting,uint8 statsStatus))"

    ])

});


// ============================================================
// 7. GET CONTRACT INFORMATION
// ============================================================

/**
 * Retrieve registered contract information by name.
 */
export function getContract(name) {

    const contract = CONTRACTS[name];

    if (!contract) {

        throw new Error(
            `Contract ${name} is not registered.`
        );

    }

    return contract;

}


// ============================================================
// 8. GET CONTRACT ADDRESS
// ============================================================

/**
 * Retrieve the address of a registered contract.
 */
export function getContractAddress(name) {

    return getContract(name).address;

}


// ============================================================
// 9. GET TOKEN DECIMALS
// ============================================================

/**
 * Retrieve token decimal precision.
 */
export function getTokenDecimals(name) {

    return getContract(name).decimals;

}


// ============================================================
// 10. GET TOKEN SYMBOL
// ============================================================

/**
 * Retrieve the registered token symbol.
 */
export function getTokenSymbol(name) {

    return getContract(name).symbol;

}


// ============================================================
// 11. GET TOKEN INFORMATION
// ============================================================

/**
 * Retrieve complete token information.
 */
export function getTokenInfo(name) {

    return getContract(name);

}


// ============================================================
// 12. GET ALL REGISTERED CONTRACTS
// ============================================================

/**
 * Return all registered ERC-20 contracts.
 */
export function getAllContracts() {

    return Object.entries(CONTRACTS).map(
        ([key, contract]) => ({

            id: key,

            ...contract

        })
    );

}


// ============================================================
// 13. GENERATE BLOCKCHAIN EXPLORER URL
// ============================================================

/**
 * Generate a Polygonscan address URL.
 */
export function getExplorerAddress(name) {

    const contract = getContract(name);

    return `${NETWORK.EXPLORER}/address/${contract.address}`;

}


// ============================================================
// 14. VALIDATE REGISTERED CONTRACT ADDRESS
// ============================================================

/**
 * Check whether an address belongs to a registered contract.
 */
export function isRegisteredContract(address) {

    if (!address) return false;

    return Object.values(CONTRACTS).some(

        contract =>
            contract.address.toLowerCase() ===
            address.toLowerCase()

    );

}


// ============================================================
// 15. DEFAULT REGISTRY EXPORT
// ============================================================

export default {

    NETWORK,

    CONTRACTS,

    LIQUIDITY,

    NATIVE_TOKEN,

    ABIS,

    getContract,

    getContractAddress,

    getTokenDecimals,

    getTokenSymbol,

    getTokenInfo,

    getAllContracts,

    getExplorerAddress,

    isRegisteredContract

};
