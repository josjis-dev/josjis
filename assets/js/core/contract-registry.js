
/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: CONTRACT REGISTRY
 * FILE: assets/js/core/contract-registry.js
 * ============================================================
 *
 * PURPOSE:
 * Centralizes blockchain network, token, contract,
 * liquidity, dependency, and ABI information.
 *
 * RESPONSIBILITIES:
 * - Load central application configuration.
 * - Register supported ERC20 tokens.
 * - Register native blockchain currency.
 * - Register smart contracts.
 * - Store contract ABI definitions.
 * - Provide contract lookup helpers.
 * - Generate blockchain explorer URLs.
 * - Validate registered contract addresses.
 *
 * IMPORTANT:
 * This module stores metadata and ABI definitions.
 * It does not execute blockchain transactions.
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

if (
    !APP_CONFIG ||
    typeof APP_CONFIG !== "object"
) {
    throw new Error(
        "Application configuration is unavailable."
    );
}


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
        throw new Error(
            "Invalid blockchain address."
        );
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

function hasOwn(object, key) {

    return (
        object !== null &&
        typeof object === "object" &&
        Object.prototype.hasOwnProperty.call(object, key)
    );

}


// ============================================================
// 3. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;

if (
    !NETWORK_CONFIG ||
    !NETWORK_CONFIG.nativeCurrency ||
    !NETWORK_CONFIG.explorer
) {
    throw new Error(
        "Network configuration is incomplete."
    );
}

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

if (
    !TOKEN_CONFIG ||
    typeof TOKEN_CONFIG !== "object"
) {
    throw new Error(
        "Token configuration is unavailable."
    );
}

const tokenRegistry = {};

for (const [tokenName, token] of Object.entries(TOKEN_CONFIG)) {

    if (
        !token ||
        typeof token !== "object" ||
        token.standard !== "ERC20"
    ) {
        continue;
    }

    if (
        !isValidAddress(token.address) ||
        typeof token.symbol !== "string" ||
        !token.symbol.trim() ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            `Invalid ERC20 configuration: ${tokenName}.`
        );
    }

    tokenRegistry[tokenName] = {

        name: token.name,

        symbol: token.symbol,

        address: token.address,

        decimals: token.decimals,

        type: token.standard,

        description: token.description

    };

}

if (Object.keys(tokenRegistry).length === 0) {

    throw new Error(
        "No valid ERC20 tokens are registered."
    );

}

export const CONTRACTS = deepFreeze(tokenRegistry);


// ============================================================
// 5. SMART CONTRACT REGISTRY
// ============================================================

const CONTRACT_CONFIG = APP_CONFIG.contracts;

if (
    !CONTRACT_CONFIG ||
    typeof CONTRACT_CONFIG !== "object"
) {
    throw new Error(
        "Smart contract configuration is unavailable."
    );
}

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

if (
    !STAKING_CONFIG ||
    !STAKING_CONFIG.transaction
) {
    throw new Error(
        "Staking configuration is incomplete."
    );
}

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

        CONFIRMATIONS:
            STAKING_CONFIG.transaction.confirmations,

        TIMEOUT:
            STAKING_CONFIG.transaction.timeout

    }

});


// ============================================================
// 7. LIQUIDITY CONFIGURATION
// ============================================================

const LIQUIDITY_CONFIG = APP_CONFIG.liquidity;

if (
    !LIQUIDITY_CONFIG ||
    !LIQUIDITY_CONFIG.poolKey
) {
    throw new Error(
        "Liquidity configuration is incomplete."
    );
}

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

if (
    !NATIVE_TOKEN_CONFIG ||
    NATIVE_TOKEN_CONFIG.standard !== "NATIVE"
) {
    throw new Error(
        "Native token configuration is invalid."
    );
}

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

    if (
        typeof name !== "string" ||
        !hasOwn(CONTRACTS, name)
    ) {
        throw new Error(
            `Contract ${name} is not registered.`
        );
    }

    return CONTRACTS[name];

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

    if (
        typeof name !== "string" ||
        !hasOwn(SMART_CONTRACTS, name)
    ) {
        throw new Error(
            `Smart contract ${name} is not registered.`
        );
    }

    return SMART_CONTRACTS[name];

}


// ============================================================
// 21. GET REGISTERED CONTRACT ADDRESS
// ============================================================

/**
 * Resolves an address from either the token registry
 * or the smart contract registry.
 *
 * @param {string} name - Registered contract identifier.
 * @returns {string} Contract address.
 */
export function getRegisteredContractAddress(name) {

    if (
        typeof name !== "string" ||
        !name.trim()
    ) {
        throw new Error(
            "A valid contract name is required."
        );
    }

    if (hasOwn(CONTRACTS, name)) {

        return normalizeAddress(
            CONTRACTS[name].address
        );

    }

    if (hasOwn(SMART_CONTRACTS, name)) {

        return normalizeAddress(
            SMART_CONTRACTS[name].address
        );

    }

    throw new Error(
        `Contract ${name} is not registered.`
    );

}


// ============================================================
// 22. GENERATE EXPLORER ADDRESS URL
// ============================================================

export function getExplorerAddress(name) {

    const address = getRegisteredContractAddress(name);

    if (
        typeof NETWORK.EXPLORER_ADDRESS !== "string" ||
        !NETWORK.EXPLORER_ADDRESS
    ) {
        throw new Error(
            "Explorer address URL is not configured."
        );
    }

    return `${NETWORK.EXPLORER_ADDRESS}${address}`;

}


// ============================================================
// 23. GENERATE EXPLORER TRANSACTION URL
// ============================================================

export function getExplorerTransaction(hash) {

    if (
        typeof hash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(hash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    if (
        typeof NETWORK.EXPLORER_TRANSACTION !== "string" ||
        !NETWORK.EXPLORER_TRANSACTION
    ) {
        throw new Error(
            "Explorer transaction URL is not configured."
        );
    }

    return `${NETWORK.EXPLORER_TRANSACTION}${hash}`;

}


// ============================================================
// 24. GENERATE EXPLORER TOKEN URL
// ============================================================

export function getExplorerToken(name) {

    const contract = getContract(name);

    if (
        typeof NETWORK.EXPLORER_TOKEN !== "string" ||
        !NETWORK.EXPLORER_TOKEN
    ) {
        throw new Error(
            "Explorer token URL is not configured."
        );
    }

    return `${NETWORK.EXPLORER_TOKEN}${normalizeAddress(
        contract.address
    )}`;

}


// ============================================================
// 25. VALIDATE REGISTERED CONTRACT ADDRESS
// ============================================================

export function isRegisteredContract(address) {

    if (!isValidAddress(address)) {
        return false;
    }

    const normalized = normalizeAddress(address);

    const tokenMatch = Object.values(CONTRACTS).some(
        contract => {

            return (
                isValidAddress(contract.address) &&
                normalizeAddress(contract.address) === normalized
            );

        }
    );

    if (tokenMatch) {
        return true;
    }

    return Object.values(SMART_CONTRACTS).some(
        contract => {

            return (
                isValidAddress(contract.address) &&
                normalizeAddress(contract.address) === normalized
            );

        }
    );

}


// ============================================================
// 26. GET CONFIGURATION VERSION
// ============================================================

export function getRegistryConfigVersion() {

    return APP_CONFIG.configVersion;

}


// ============================================================
// 27. DEFAULT REGISTRY EXPORT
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

    getRegisteredContractAddress,

    getExplorerAddress,

    getExplorerTransaction,

    getExplorerToken,

    isRegisteredContract,

    getRegistryConfigVersion

});
