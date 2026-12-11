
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
 * - Load configuration from app-config.js.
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
 */

// ============================================================
// 1. APPLICATION CONFIGURATION
// ============================================================

import {
    NETWORK_CONFIG,
    CONTRACT_ADDRESSES,
    TOKEN_CONFIG,
    LIQUIDITY_CONFIG
} from "../config/app-config.js";


// ============================================================
// 2. NETWORK CONFIGURATION
// ============================================================

export const NETWORK = Object.freeze({

    NAME: NETWORK_CONFIG.NAME,

    CHAIN_ID: NETWORK_CONFIG.CHAIN_ID,

    SYMBOL: NETWORK_CONFIG.NATIVE_CURRENCY.SYMBOL,

    EXPLORER: NETWORK_CONFIG.EXPLORER_URL

});


// ============================================================
// 3. TOKEN CONTRACT REGISTRY
// ============================================================

export const CONTRACTS = Object.freeze({

    JJS: Object.freeze({

        name: TOKEN_CONFIG.JJS.NAME,

        symbol: TOKEN_CONFIG.JJS.SYMBOL,

        address: TOKEN_CONFIG.JJS.ADDRESS,

        decimals: TOKEN_CONFIG.JJS.DECIMALS,

        type: "ERC20",

        description: "Official JosJis Token"

    }),

    USDT0: Object.freeze({

        name: TOKEN_CONFIG.USDT0.NAME,

        symbol: TOKEN_CONFIG.USDT0.SYMBOL,

        address: TOKEN_CONFIG.USDT0.ADDRESS,

        decimals: TOKEN_CONFIG.USDT0.DECIMALS,

        type: "ERC20",

        description: "USDT on Polygon"

    })

});


// ============================================================
// 4. LIQUIDITY CONFIGURATION
// ============================================================

/**
 * Centralized Uniswap V4 pool configuration.
 *
 * Addresses and pool parameters are loaded from app-config.js.
 * The pool key retains the original currency ordering.
 */
export const LIQUIDITY = Object.freeze({

    NETWORK_CHAIN_ID:
        LIQUIDITY_CONFIG.NETWORK_CHAIN_ID,

    POOL_MANAGER:
        LIQUIDITY_CONFIG.POOL_MANAGER,

    RESERVES_LENS:
        LIQUIDITY_CONFIG.RESERVES_LENS,

    EXPECTED_POOL_ID:
        LIQUIDITY_CONFIG.EXPECTED_POOL_ID,

    REFRESH_INTERVAL:
        LIQUIDITY_CONFIG.REFRESH_INTERVAL,

    POOL_KEY: Object.freeze({

        currency0: LIQUIDITY_CONFIG.POOL_KEY.currency0,

        currency1: LIQUIDITY_CONFIG.POOL_KEY.currency1,

        fee: LIQUIDITY_CONFIG.POOL_KEY.fee,

        tickSpacing: LIQUIDITY_CONFIG.POOL_KEY.tickSpacing,

        hooks: LIQUIDITY_CONFIG.POOL_KEY.hooks

    })

});


// ============================================================
// 5. NATIVE TOKEN CONFIGURATION
// ============================================================

export const NATIVE_TOKEN = Object.freeze({

    name: "Polygon Ecosystem Token",

    symbol: NETWORK.SYMBOL,

    decimals: NETWORK_CONFIG.NATIVE_CURRENCY.DECIMALS,

    type: "NATIVE"

});


// ============================================================
// 6. SMART CONTRACT ABI REGISTRY
// ============================================================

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

export function getContractAddress(name) {

    return getContract(name).address;

}


// ============================================================
// 9. GET TOKEN DECIMALS
// ============================================================

export function getTokenDecimals(name) {

    return getContract(name).decimals;

}


// ============================================================
// 10. GET TOKEN SYMBOL
// ============================================================

export function getTokenSymbol(name) {

    return getContract(name).symbol;

}


// ============================================================
// 11. GET TOKEN INFORMATION
// ============================================================

export function getTokenInfo(name) {

    return getContract(name);

}


// ============================================================
// 12. GET ALL REGISTERED CONTRACTS
// ============================================================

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

export function getExplorerAddress(name) {

    const contract = getContract(name);

    return `${NETWORK.EXPLORER}/address/${contract.address}`;

}


// ============================================================
// 14. VALIDATE REGISTERED CONTRACT ADDRESS
// ============================================================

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
