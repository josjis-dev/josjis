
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
 * contract, liquidity, dependency, and ABI information.
 *
 * RESPONSIBILITIES:
 * - Load configuration from the central configuration loader.
 * - Register supported ERC-20 tokens.
 * - Register native blockchain currency.
 * - Register staking and liquidity contracts.
 * - Store smart contract ABI definitions.
 * - Provide contract lookup helpers.
 * - Generate blockchain explorer URLs.
 * - Validate registered contract addresses.
 *
 * NOTE:
 * This module stores metadata and ABI definitions.
 * It does not execute blockchain transactions.
 * ============================================================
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
// 2. INTERNAL HELPERS
// ============================================================

function isValidAddress(address) {
    return (
        typeof address === "string" &&
        /^0x[a-fA-F0-9]{40}$/.test(address) &&
        !/^0x0{40}$/i.test(address)
    );
}

function normalizeAddress(address) {
    if (!isValidAddress(address)) {
        throw new Error("Invalid blockchain address.");
    }

    return address.toLowerCase();
}

function deepFreeze(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Object.isFrozen(value)
    ) {
        return value;
    }

    Object.freeze(value);

    for (const item of Object.values(value)) {
        deepFreeze(item);
    }

    return value;
}


// ============================================================
// 3. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;

export const NETWORK = deepFreeze({

    NAME: NETWORK_CONFIG.name,

    CHAIN_ID: NETWORK_CONFIG.chainId,

    CHAIN_HEX: NETWORK_CONFIG.chainHex,

    SYMBOL: NETWORK_CONFIG.nativeCurrency.symbol,

    DECIMALS: NETWORK_CONFIG.nativeCurrency.decimals,

    RPC_NETWORK: NETWORK_CONFIG.rpcNetwork,

    EXPLORER: NETWORK_CONFIG.explorer.baseUrl,

    EXPLORER_ADDRESS:
        NETWORK_CONFIG.explorer.addressUrl,

    EXPLORER_TOKEN:
        NETWORK_CONFIG.explorer.tokenUrl,

    EXPLORER_TRANSACTION:
        NETWORK_CONFIG.explorer.transactionUrl

});


// ============================================================
// 4. TOKEN CONTRACT REGISTRY
// ============================================================

const TOKEN_CONFIG = APP_CONFIG.tokens;

export const CONTRACTS = deepFreeze({

    JJS: {

        name: TOKEN_CONFIG.JJS.name,

        symbol: TOKEN_CONFIG.JJS.symbol,

        address: TOKEN_CONFIG.JJS.address,

        decimals: TOKEN_CONFIG.JJS.decimals,

        type: TOKEN_CONFIG.JJS.standard,

        description: "Official JosJis Token"

    },

    USDT0: {

        name: TOKEN_CONFIG.USDT0.name,

        symbol: TOKEN_CONFIG.USDT0.symbol,

        address: TOKEN_CONFIG.USDT0.address,

        decimals: TOKEN_CONFIG.USDT0.decimals,

        type: TOKEN_CONFIG.USDT0.standard,

        description: "USDT on Polygon"

    }

});


// ============================================================
// 5. SMART CONTRACT REGISTRY
// ============================================================

const CONTRACT_CONFIG = APP_CONFIG.contracts;

export const SMART_CONTRACTS = deepFreeze({

    JJS_TOKEN: {
        address: CONTRACT_CONFIG.JJS_TOKEN,
        type: "ERC20",
        network: NETWORK.NAME
    },

    JJS_STAKING: {
        address: CONTRACT_CONFIG.JJS_STAKING,
        type: "STAKING",
        network: NETWORK.NAME
    },

    JJS_LOCKER: {
        address: CONTRACT_CONFIG.JJS_LOCKER,
        type: "LIQUIDITY_LOCKER",
        network: NETWORK.NAME
    },

    JJS_LIQUIDITY: {
        address: CONTRACT_CONFIG.JJS_LIQUIDITY,
        type: "LIQUIDITY",
        network: NETWORK.NAME
    }

});


// ============================================================
// 6. STAKING CONFIGURATION
// ============================================================

const STAKING_CONFIG = APP_CONFIG.staking;

export const STAKING = deepFreeze({

    CONTRACT_ADDRESS: STAKING_CONFIG.contractAddress,

    DEPLOYMENT_BLOCK: STAKING_CONFIG.deploymentBlock,

    AUTO_REFRESH: STAKING_CONFIG.autoRefresh,

    LOG_CHUNK_SIZE: STAKING_CONFIG.logChunkSize,

    EVENT_SCAN_OVERLAP: STAKING_CONFIG.eventScanOverlap,

    EVENT_SCAN_CONCURRENCY: STAKING_CONFIG.eventScanConcurrency,

    POSITION_BATCH_SIZE: STAKING_CONFIG.positionBatchSize,

    CACHE_DURATION: STAKING_CONFIG.cacheDuration,

    TRANSACTION: {
        CONFIRMATIONS: STAKING_CONFIG.transaction.confirmations,
        TIMEOUT: STAKING_CONFIG.transaction.timeout
    }

});


// ============================================================
// 7. LIQUIDITY CONFIGURATION
// ============================================================

const LIQUIDITY_CONFIG = APP_CONFIG.liquidity;

export const LIQUIDITY = deepFreeze({

    NETWORK_CHAIN_ID: LIQUIDITY_CONFIG.chainId,

    POOL_MANAGER: LIQUIDITY_CONFIG.poolManager,

    RESERVES_LENS: LIQUIDITY_CONFIG.reservesLens,

    EXPECTED_POOL_ID: LIQUIDITY_CONFIG.expectedPoolId,

    REFRESH_INTERVAL: LIQUIDITY_CONFIG.refreshInterval,

    POOL_KEY: {

        currency0: LIQUIDITY_CONFIG.poolKey.currency0,

        currency1: LIQUIDITY_CONFIG.poolKey.currency1,

        fee: LIQUIDITY_CONFIG.poolKey.fee,

        tickSpacing: LIQUIDITY_CONFIG.poolKey.tickSpacing,

        hooks: LIQUIDITY_CONFIG.poolKey.hooks

    }

});


// ============================================================
// 8. NATIVE TOKEN CONFIGURATION
// ============================================================

const NATIVE_TOKEN_CONFIG = TOKEN_CONFIG.POL;

export const NATIVE_TOKEN = deepFreeze({

    name: NATIVE_TOKEN_CONFIG.name,

    symbol: NATIVE_TOKEN_CONFIG.symbol,

    decimals: NATIVE_TOKEN_CONFIG.decimals,

    type: NATIVE_TOKEN_CONFIG.standard,

    address: NATIVE_TOKEN_CONFIG.address

});


// ============================================================
// 9. DEPENDENCY CONFIGURATION
// ============================================================

export const DEPENDENCIES = deepFreeze({

    ETHERS: APP_CONFIG.dependencies.ethers,

    REOWN_APPKIT: APP_CONFIG.dependencies.reownAppKit,

    REOWN_ETHERS_ADAPTER:
        APP_CONFIG.dependencies.reownEthersAdapter

});


// ============================================================
// 10. APPKIT CONFIGURATION
// ============================================================

export const APPKIT_CONFIG = deepFreeze({

    PROJECT_ID: APP_CONFIG.appKit.projectId,

    NETWORK: APP_CONFIG.appKit.network,

    ENABLE_RECONNECT: APP_CONFIG.appKit.enableReconnect,

    ENABLE_ANALYTICS: APP_CONFIG.appKit.enableAnalytics,

    METADATA: APP_CONFIG.appKit.metadata

});


// ============================================================
// 11. RPC CONFIGURATION
// ============================================================

export const RPC_CONFIG = deepFreeze({

    TIMEOUT: APP_CONFIG.rpc.timeout,

    RETRY_ATTEMPTS: APP_CONFIG.rpc.retryAttempts,

    RETRY_DELAY: APP_CONFIG.rpc.retryDelay,

    HEALTH_CHECK_INTERVAL:
        APP_CONFIG.rpc.healthCheckInterval,

    FAILURE_THRESHOLD:
        APP_CONFIG.rpc.failureThreshold,

    COOLDOWN_PERIOD:
        APP_CONFIG.rpc.cooldownPeriod,

    ENDPOINTS: APP_CONFIG.rpc.endpoints

});


// ============================================================
// 12. DONATION CONFIGURATION
// ============================================================

export const DONATION_CONFIG = deepFreeze({

    WALLET_ADDRESS: APP_CONFIG.donations.walletAddress,

    SUPPORTED_TOKENS: APP_CONFIG.donations.supportedTokens

});


// ============================================================
// 13. SMART CONTRACT ABI REGISTRY
// ============================================================

export const ABIS = deepFreeze({

    ERC20: [

        "function name() view returns (string)",

        "function symbol() view returns (string)",

        "function decimals() view returns (uint8)",

        "function totalSupply() view returns (uint256)",

        "function balanceOf(address account) view returns (uint256)",

        "function transfer(address to, uint256 amount) returns (bool)",

        "function allowance(address owner, address spender) view returns (uint256)",

        "function approve(address spender, uint256 amount) returns (bool)",

        "function transferFrom(address from, address to, uint256 amount) returns (bool)"

    ],

    UNISWAP_V4_RESERVES_LENS: [

        "function getPoolTVL(address poolManager, (address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) key) view returns ((uint256 coreAmount0,uint256 coreAmount1,uint256 hookReserves0,uint256 hookReserves1,uint256 hookEffective0,uint256 hookEffective1,uint160 sqrtPriceX96,int24 tick,uint128 activeLiquidity,uint256 blockNumber,address statsProvider,uint16 hookPermissions,bool hasCustomAccounting,uint8 statsStatus))"

    ]

});


// ============================================================
// 14. GET CONTRACT INFORMATION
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
// 15. GET CONTRACT ADDRESS
// ============================================================

export function getContractAddress(name) {

    return getContract(name).address;

}


// ============================================================
// 16. GET TOKEN DECIMALS
// ============================================================

export function getTokenDecimals(name) {

    return getContract(name).decimals;

}


// ============================================================
// 17. GET TOKEN SYMBOL
// ============================================================

export function getTokenSymbol(name) {

    return getContract(name).symbol;

}


// ============================================================
// 18. GET TOKEN INFORMATION
// ============================================================

export function getTokenInfo(name) {

    return getContract(name);

}


// ============================================================
// 19. GET ALL REGISTERED CONTRACTS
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
// 20. GET SMART CONTRACT INFORMATION
// ============================================================

export function getSmartContract(name) {

    const contract = SMART_CONTRACTS[name];

    if (!contract) {
        throw new Error(
            `Smart contract ${name} is not registered.`
        );
    }

    return contract;

}


// ============================================================
// 21. GENERATE EXPLORER URLS
// ============================================================

export function getExplorerAddress(name) {

    const contract = getContract(name);

    return `${NETWORK.EXPLORER_ADDRESS}${contract.address}`;

}

export function getExplorerTransaction(hash) {

    if (
        typeof hash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(hash)
    ) {
        throw new Error("Invalid transaction hash.");
    }

    return `${NETWORK.EXPLORER_TRANSACTION}${hash}`;

}

export function getExplorerToken(name) {

    const contract = getContract(name);

    return `${NETWORK.EXPLORER_TOKEN}${contract.address}`;

}


// ============================================================
// 22. VALIDATE REGISTERED CONTRACT ADDRESS
// ============================================================

export function isRegisteredContract(address) {

    if (!isValidAddress(address)) {
        return false;
    }

    const normalized = normalizeAddress(address);

    return Object.values(SMART_CONTRACTS).some(
        (contract) =>
            contract.address !== null &&
            normalizeAddress(contract.address) === normalized
    ) || Object.values(CONTRACTS).some(
        (contract) =>
            normalizeAddress(contract.address) === normalized
    );

}


// ============================================================
// 23. GET CONFIGURATION VERSION
// ============================================================

export function getRegistryConfigVersion() {

    return APP_CONFIG.configVersion;

}


// ============================================================
// 24. DEFAULT REGISTRY EXPORT
// ============================================================

export default deepFreeze({

    NETWORK,

    CONTRACTS,

    SMART_CONTRACTS,

    STAKING,

    LIQUIDITY,

    NATIVE_TOKEN,

    DEPENDENCIES,

    APPKIT_CONFIG,

    RPC_CONFIG,

    DONATION_CONFIG,

    ABIS,

    getContract,

    getContractAddress,

    getTokenDecimals,

    getTokenSymbol,

    getTokenInfo,

    getAllContracts,

    getSmartContract,

    getExplorerAddress,

    getExplorerTransaction,

    getExplorerToken,

    isRegisteredContract,

    getRegistryConfigVersion

});
