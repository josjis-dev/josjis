
/**
 * Central registry for blockchain network, tokens, contracts,
 * application dependencies, and ABI definitions.
 */

import {
    configReady,
    getConfig
} from "../../../config/config-loader.js";

await configReady;

const APP_CONFIG = getConfig();

// ============================================================
// 1. INTERNAL HELPERS
// ============================================================

function isPlainObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function hasOwn(object, key) {
    return (
        isPlainObject(object) &&
        Object.prototype.hasOwnProperty.call(object, key)
    );
}

function isValidAddress(address, allowZero = false) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        return false;
    }

    return allowZero || !/^0x0{40}$/i.test(address);
}

function normalizeAddress(address) {
    if (!isValidAddress(address)) {
        throw new Error("Invalid blockchain address.");
    }

    return address.toLowerCase();
}

function addressesEqual(first, second) {
    return (
        isValidAddress(first) &&
        isValidAddress(second) &&
        first.toLowerCase() === second.toLowerCase()
    );
}

function isPositiveInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value > 0
    );
}

function isNonNegativeInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

function isValidUrl(value) {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

function validateRequiredAddress(address, name) {
    if (!isValidAddress(address)) {
        throw new Error(
            `Invalid or missing contract address: ${name}.`
        );
    }
}

function validateOptionalAddress(address, name) {
    if (
        address !== null &&
        !isValidAddress(address)
    ) {
        throw new Error(
            `Invalid optional contract address: ${name}.`
        );
    }
}

function validateUrl(value, name) {
    if (!isValidUrl(value)) {
        throw new Error(
            `Invalid HTTPS URL: ${name}.`
        );
    }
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
// 2. ROOT CONFIGURATION VALIDATION
// ============================================================

if (!isPlainObject(APP_CONFIG)) {
    throw new Error(
        "Application configuration is unavailable."
    );
}

const requiredSections = [
    "network",
    "rpc",
    "tokens",
    "contracts",
    "staking",
    "liquidity",
    "dependencies",
    "appKit",
    "donations"
];

for (const section of requiredSections) {
    if (!isPlainObject(APP_CONFIG[section])) {
        throw new Error(
            `Missing configuration section: ${section}.`
        );
    }
}

// ============================================================
// 3. NETWORK CONFIGURATION
// ============================================================

const NETWORK_CONFIG = APP_CONFIG.network;
const NATIVE_CURRENCY = NETWORK_CONFIG.nativeCurrency;
const EXPLORER_CONFIG = NETWORK_CONFIG.explorer;

if (
    !isPlainObject(NATIVE_CURRENCY) ||
    !isPlainObject(EXPLORER_CONFIG)
) {
    throw new Error(
        "Network configuration is incomplete."
    );
}

if (
    !isPositiveInteger(NETWORK_CONFIG.chainId) ||
    NETWORK_CONFIG.chainHex !==
        `0x${NETWORK_CONFIG.chainId.toString(16)}` ||
    typeof NETWORK_CONFIG.name !== "string" ||
    !NETWORK_CONFIG.name.trim() ||
    typeof NETWORK_CONFIG.rpcNetwork !== "string" ||
    !NETWORK_CONFIG.rpcNetwork.trim()
) {
    throw new Error(
        "Invalid blockchain network configuration."
    );
}

const APP_INFO_CONFIG = APP_CONFIG.app;

if (
    !isPlainObject(APP_INFO_CONFIG) ||
    !isPositiveInteger(APP_INFO_CONFIG.defaultChainId)
) {
    throw new Error(
        "Invalid application network configuration."
    );
}

if (
    APP_INFO_CONFIG.defaultChainId !== NETWORK_CONFIG.chainId
) {
    throw new Error(
        "Application default chain ID does not match the network configuration."
    );
}

if (
    typeof NATIVE_CURRENCY.symbol !== "string" ||
    !NATIVE_CURRENCY.symbol.trim() ||
    !Number.isInteger(NATIVE_CURRENCY.decimals) ||
    NATIVE_CURRENCY.decimals < 0 ||
    NATIVE_CURRENCY.decimals > 255
) {
    throw new Error(
        "Invalid native currency configuration."
    );
}

validateUrl(
    EXPLORER_CONFIG.baseUrl,
    "network.explorer.baseUrl"
);

validateUrl(
    EXPLORER_CONFIG.addressUrl,
    "network.explorer.addressUrl"
);

validateUrl(
    EXPLORER_CONFIG.tokenUrl,
    "network.explorer.tokenUrl"
);

validateUrl(
    EXPLORER_CONFIG.transactionUrl,
    "network.explorer.transactionUrl"
);

export const NETWORK = deepFreeze({
    NAME: NETWORK_CONFIG.name,
    CHAIN_ID: NETWORK_CONFIG.chainId,
    CHAIN_HEX: NETWORK_CONFIG.chainHex,
    SYMBOL: NATIVE_CURRENCY.symbol,
    DECIMALS: NATIVE_CURRENCY.decimals,
    RPC_NETWORK: NETWORK_CONFIG.rpcNetwork,
    EXPLORER: EXPLORER_CONFIG.baseUrl,
    EXPLORER_ADDRESS: EXPLORER_CONFIG.addressUrl,
    EXPLORER_TOKEN: EXPLORER_CONFIG.tokenUrl,
    EXPLORER_TRANSACTION: EXPLORER_CONFIG.transactionUrl
});

// ============================================================
// 4. TOKEN REGISTRY
// ============================================================

const TOKEN_CONFIG = APP_CONFIG.tokens;
const tokenRegistry = {};
const nativeTokenRegistry = {};

for (const [tokenName, token] of Object.entries(TOKEN_CONFIG)) {

    if (!isPlainObject(token)) {
        throw new Error(
            `Invalid token configuration: ${tokenName}.`
        );
    }

    if (token.standard === "NATIVE") {

        if (token.address !== null) {
            throw new Error(
                `Native token address must be null: ${tokenName}.`
            );
        }

        if (
            typeof token.name !== "string" ||
            !token.name.trim() ||
            typeof token.symbol !== "string" ||
            !token.symbol.trim() ||
            !Number.isInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(
                `Invalid native token metadata: ${tokenName}.`
            );
        }

        nativeTokenRegistry[tokenName] = {
            name: token.name,
            symbol: token.symbol,
            decimals: token.decimals,
            type: token.standard,
            address: null
        };

        continue;
    }

    if (token.standard !== "ERC20") {
        throw new Error(
            `Unsupported token standard: ${tokenName}.`
        );
    }

    validateRequiredAddress(
        token.address,
        `tokens.${tokenName}.address`
    );

    if (
        typeof token.name !== "string" ||
        !token.name.trim() ||
        typeof token.symbol !== "string" ||
        !token.symbol.trim() ||
        !Number.isInteger(token.decimals) ||
        token.decimals < 0 ||
        token.decimals > 255
    ) {
        throw new Error(
            `Invalid ERC20 metadata: ${tokenName}.`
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

if (Object.keys(nativeTokenRegistry).length !== 1) {
    throw new Error(
        "Exactly one native token must be registered."
    );
}

export const CONTRACTS = deepFreeze(tokenRegistry);

export const NATIVE_TOKENS = deepFreeze(
    nativeTokenRegistry
);

// ============================================================
// 5. SMART CONTRACT REGISTRY
// ============================================================

const CONTRACT_CONFIG = APP_CONFIG.contracts;

const smartContractDefinitions = {
    JJS_TOKEN: {
        type: "ERC20",
        address: CONTRACT_CONFIG.JJS_TOKEN
    },
    JJS_STAKING: {
        type: "STAKING",
        address: CONTRACT_CONFIG.JJS_STAKING
    },
    JJS_LOCKER: {
        type: "LIQUIDITY_LOCKER",
        address: CONTRACT_CONFIG.JJS_LOCKER
    },
    JJS_LIQUIDITY: {
        type: "LIQUIDITY",
        address: CONTRACT_CONFIG.JJS_LIQUIDITY
    }
};

for (const [name, contract] of Object.entries(
    smartContractDefinitions
)) {
    validateOptionalAddress(
        contract.address,
        `contracts.${name}`
    );
}

validateRequiredAddress(
    CONTRACT_CONFIG.JJS_TOKEN,
    "contracts.JJS_TOKEN"
);

if (
    !addressesEqual(
        CONTRACT_CONFIG.JJS_TOKEN,
        TOKEN_CONFIG.JJS?.address
    )
) {
    throw new Error(
        "JJS token address does not match the token registry."
    );
}

if (
    !addressesEqual(
        CONTRACT_CONFIG.JJS_STAKING,
        APP_CONFIG.staking.contractAddress
    )
) {
    throw new Error(
        "Staking contract address does not match the staking configuration."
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

if (!isPlainObject(STAKING_CONFIG.transaction)) {
    throw new Error(
        "Staking transaction configuration is incomplete."
    );
}

validateRequiredAddress(
    STAKING_CONFIG.contractAddress,
    "staking.contractAddress"
);

if (
    !isPositiveInteger(STAKING_CONFIG.deploymentBlock) ||
    !isPositiveInteger(STAKING_CONFIG.autoRefresh) ||
    !isPositiveInteger(STAKING_CONFIG.logChunkSize) ||
    !isNonNegativeInteger(STAKING_CONFIG.eventScanOverlap) ||
    !isPositiveInteger(STAKING_CONFIG.eventScanConcurrency) ||
    !isPositiveInteger(STAKING_CONFIG.positionBatchSize) ||
    !isPositiveInteger(STAKING_CONFIG.cacheDuration) ||
    !isPositiveInteger(STAKING_CONFIG.transaction.confirmations) ||
    !isPositiveInteger(STAKING_CONFIG.transaction.timeout)
) {
    throw new Error(
        "Invalid staking configuration values."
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
const POOL_KEY_CONFIG = LIQUIDITY_CONFIG.poolKey;

if (!isPlainObject(POOL_KEY_CONFIG)) {
    throw new Error(
        "Liquidity pool key configuration is incomplete."
    );
}

if (
    LIQUIDITY_CONFIG.chainId !== NETWORK.CHAIN_ID
) {
    throw new Error(
        "Liquidity chain ID does not match the network configuration."
    );
}

validateRequiredAddress(
    LIQUIDITY_CONFIG.poolManager,
    "liquidity.poolManager"
);

validateRequiredAddress(
    LIQUIDITY_CONFIG.reservesLens,
    "liquidity.reservesLens"
);

if (
    typeof LIQUIDITY_CONFIG.expectedPoolId !== "string" ||
    !/^0x[a-fA-F0-9]{64}$/.test(
        LIQUIDITY_CONFIG.expectedPoolId
    )
) {
    throw new Error(
        "Invalid liquidity expected pool ID."
    );
}

if (!isPositiveInteger(LIQUIDITY_CONFIG.refreshInterval)) {
    throw new Error(
        "Invalid liquidity refresh interval."
    );
}

validateRequiredAddress(
    POOL_KEY_CONFIG.currency0,
    "liquidity.poolKey.currency0"
);

validateRequiredAddress(
    POOL_KEY_CONFIG.currency1,
    "liquidity.poolKey.currency1"
);

if (
    addressesEqual(
        POOL_KEY_CONFIG.currency0,
        POOL_KEY_CONFIG.currency1
    )
) {
    throw new Error(
        "Liquidity pool currencies must be different."
    );
}

if (
    normalizeAddress(POOL_KEY_CONFIG.currency0) >=
    normalizeAddress(POOL_KEY_CONFIG.currency1)
) {
    throw new Error(
        "Liquidity pool currencies must be sorted by address."
    );
}

if (
    !Number.isSafeInteger(POOL_KEY_CONFIG.fee) ||
    POOL_KEY_CONFIG.fee < 0 ||
    POOL_KEY_CONFIG.fee > 1000000
) {
    throw new Error(
        "Invalid liquidity pool fee."
    );
}

if (
    !Number.isSafeInteger(POOL_KEY_CONFIG.tickSpacing) ||
    POOL_KEY_CONFIG.tickSpacing < 1 ||
    POOL_KEY_CONFIG.tickSpacing > 32767
) {
    throw new Error(
        "Invalid liquidity pool tick spacing."
    );
}

if (
    !isValidAddress(POOL_KEY_CONFIG.hooks, true)
) {
    throw new Error(
        "Invalid liquidity pool hooks address."
    );
}

const configuredJJS = TOKEN_CONFIG.JJS?.address;
const configuredUSDT0 = TOKEN_CONFIG.USDT0?.address;

if (
    !addressesEqual(
        POOL_KEY_CONFIG.currency0,
        configuredJJS
    ) ||
    !addressesEqual(
        POOL_KEY_CONFIG.currency1,
        configuredUSDT0
    )
) {
    throw new Error(
        "Liquidity pool currencies do not match the configured JJS and USDT0 tokens."
    );
}

export const LIQUIDITY = deepFreeze({
    NETWORK_CHAIN_ID: LIQUIDITY_CONFIG.chainId,
    POOL_MANAGER: LIQUIDITY_CONFIG.poolManager,
    RESERVES_LENS: LIQUIDITY_CONFIG.reservesLens,
    EXPECTED_POOL_ID: LIQUIDITY_CONFIG.expectedPoolId,
    REFRESH_INTERVAL: LIQUIDITY_CONFIG.refreshInterval,
    POOL_KEY: {
        currency0: POOL_KEY_CONFIG.currency0,
        currency1: POOL_KEY_CONFIG.currency1,
        fee: POOL_KEY_CONFIG.fee,
        tickSpacing: POOL_KEY_CONFIG.tickSpacing,
        hooks: POOL_KEY_CONFIG.hooks
    }
});

// ============================================================
// 8. NATIVE TOKEN
// ============================================================

const nativeTokenNames = Object.keys(NATIVE_TOKENS);

const nativeTokenName = nativeTokenNames[0];

const NATIVE_TOKEN_CONFIG =
    NATIVE_TOKENS[nativeTokenName];

if (
    NATIVE_TOKEN_CONFIG.symbol !== NETWORK.SYMBOL ||
    NATIVE_TOKEN_CONFIG.decimals !== NETWORK.DECIMALS
) {
    throw new Error(
        "Native token configuration does not match the network."
    );
}

export const NATIVE_TOKEN = deepFreeze({
    ...NATIVE_TOKEN_CONFIG,
    registryName: nativeTokenName
});

// ============================================================
// 9. DEPENDENCY CONFIGURATION
// ============================================================

const DEPENDENCY_CONFIG = APP_CONFIG.dependencies;

for (const name of [
    "ethers",
    "reownAppKit",
    "reownEthersAdapter"
]) {
    const dependency = DEPENDENCY_CONFIG[name];

    if (
        !isPlainObject(dependency) ||
        typeof dependency.name !== "string" ||
        !dependency.name.trim() ||
        typeof dependency.version !== "string" ||
        typeof dependency.source !== "string"
    ) {
        throw new Error(
            `Invalid dependency configuration: ${name}.`
        );
    }

    validateUrl(
        dependency.source,
        `dependencies.${name}.source`
    );
}

export const DEPENDENCIES = deepFreeze({
    ETHERS: DEPENDENCY_CONFIG.ethers,
    REOWN_APPKIT: DEPENDENCY_CONFIG.reownAppKit,
    REOWN_ETHERS_ADAPTER:
        DEPENDENCY_CONFIG.reownEthersAdapter
});

// ============================================================
// 10. APPKIT CONFIGURATION
// ============================================================

const APPKIT_SOURCE_CONFIG = APP_CONFIG.appKit;

if (
    typeof APPKIT_SOURCE_CONFIG.projectId !== "string" ||
    !/^[a-fA-F0-9]{32}$/.test(
        APPKIT_SOURCE_CONFIG.projectId
    ) ||
    APPKIT_SOURCE_CONFIG.network !== NETWORK.RPC_NETWORK ||
    typeof APPKIT_SOURCE_CONFIG.enableReconnect !== "boolean" ||
    typeof APPKIT_SOURCE_CONFIG.enableAnalytics !== "boolean" ||
    !isPlainObject(APPKIT_SOURCE_CONFIG.metadata)
) {
    throw new Error(
        "Invalid AppKit configuration."
    );
}

export const APPKIT_CONFIG = deepFreeze({
    PROJECT_ID: APPKIT_SOURCE_CONFIG.projectId,
    NETWORK: APPKIT_SOURCE_CONFIG.network,
    ENABLE_RECONNECT: APPKIT_SOURCE_CONFIG.enableReconnect,
    ENABLE_ANALYTICS: APPKIT_SOURCE_CONFIG.enableAnalytics,
    METADATA: APPKIT_SOURCE_CONFIG.metadata
});

// ============================================================
// 11. RPC CONFIGURATION
// ============================================================

const RPC_SOURCE_CONFIG = APP_CONFIG.rpc;

if (
    !Array.isArray(RPC_SOURCE_CONFIG.endpoints) ||
    RPC_SOURCE_CONFIG.endpoints.length === 0 ||
    !isPositiveInteger(RPC_SOURCE_CONFIG.timeout) ||
    !isNonNegativeInteger(RPC_SOURCE_CONFIG.retryAttempts) ||
    !isNonNegativeInteger(RPC_SOURCE_CONFIG.retryDelay) ||
    !isPositiveInteger(RPC_SOURCE_CONFIG.healthCheckInterval) ||
    !isPositiveInteger(RPC_SOURCE_CONFIG.failureThreshold) ||
    !isPositiveInteger(RPC_SOURCE_CONFIG.cooldownPeriod)
) {
    throw new Error(
        "Invalid RPC configuration."
    );
}

export const RPC_CONFIG = deepFreeze({
    TIMEOUT: RPC_SOURCE_CONFIG.timeout,
    RETRY_ATTEMPTS: RPC_SOURCE_CONFIG.retryAttempts,
    RETRY_DELAY: RPC_SOURCE_CONFIG.retryDelay,
    HEALTH_CHECK_INTERVAL:
        RPC_SOURCE_CONFIG.healthCheckInterval,
    FAILURE_THRESHOLD:
        RPC_SOURCE_CONFIG.failureThreshold,
    COOLDOWN_PERIOD:
        RPC_SOURCE_CONFIG.cooldownPeriod,
    ENDPOINTS: RPC_SOURCE_CONFIG.endpoints
});

// ============================================================
// 12. DONATION CONFIGURATION
// ============================================================

const DONATION_SOURCE_CONFIG = APP_CONFIG.donations;

validateRequiredAddress(
    DONATION_SOURCE_CONFIG.walletAddress,
    "donations.walletAddress"
);

if (
    !Array.isArray(DONATION_SOURCE_CONFIG.supportedTokens) ||
    DONATION_SOURCE_CONFIG.supportedTokens.length === 0
) {
    throw new Error(
        "Invalid donation supported tokens configuration."
    );
}

const supportedDonationTokens = [
    ...DONATION_SOURCE_CONFIG.supportedTokens
];

if (
    supportedDonationTokens.some(
        tokenName =>
            typeof tokenName !== "string" ||
            !tokenName.trim()
    )
) {
    throw new Error(
        "Donation token identifiers must be valid strings."
    );
}

if (
    new Set(supportedDonationTokens).size !==
    supportedDonationTokens.length
) {
    throw new Error(
        "Duplicate donation tokens are not allowed."
    );
}

for (const tokenName of supportedDonationTokens) {

    const isRegisteredERC20 = hasOwn(
        CONTRACTS,
        tokenName
    );

    const isRegisteredNative = hasOwn(
        NATIVE_TOKENS,
        tokenName
    );

    if (!isRegisteredERC20 && !isRegisteredNative) {
        throw new Error(
            `Unsupported donation token: ${tokenName}.`
        );
    }
}

export const DONATION_CONFIG = deepFreeze({
    WALLET_ADDRESS: DONATION_SOURCE_CONFIG.walletAddress,
    SUPPORTED_TOKENS: supportedDonationTokens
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
// 14. TOKEN LOOKUP FUNCTIONS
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

export function getContractAddress(name) {
    return getContract(name).address;
}

export function getTokenDecimals(name) {
    return getContract(name).decimals;
}

export function getTokenSymbol(name) {
    return getContract(name).symbol;
}

export function getTokenInfo(name) {
    return getContract(name);
}

export function getAllContracts() {
    return Object.entries(CONTRACTS).map(
        ([key, contract]) => ({
            id: key,
            ...contract
        })
    );
}

// ============================================================
// 15. NATIVE TOKEN LOOKUP FUNCTIONS
// ============================================================

export function getNativeToken(name = nativeTokenName) {
    if (
        typeof name !== "string" ||
        !hasOwn(NATIVE_TOKENS, name)
    ) {
        throw new Error(
            `Native token ${name} is not registered.`
        );
    }

    return NATIVE_TOKENS[name];
}

export function getAllNativeTokens() {
    return Object.entries(NATIVE_TOKENS).map(
        ([key, token]) => ({
            id: key,
            ...token
        })
    );
}

// ============================================================
// 16. SMART CONTRACT LOOKUP FUNCTIONS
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
        const address = SMART_CONTRACTS[name].address;

        if (!isValidAddress(address)) {
            throw new Error(
                `Contract address is not configured: ${name}.`
            );
        }

        return normalizeAddress(address);
    }

    throw new Error(
        `Contract ${name} is not registered.`
    );
}

// ============================================================
// 17. EXPLORER URL FUNCTIONS
// ============================================================

export function getExplorerAddress(name) {
    const address = getRegisteredContractAddress(name);

    return `${NETWORK.EXPLORER_ADDRESS}${address}`;
}

export function getExplorerTransaction(hash) {
    if (
        typeof hash !== "string" ||
        !/^0x[a-fA-F0-9]{64}$/.test(hash)
    ) {
        throw new Error(
            "Invalid transaction hash."
        );
    }

    return `${NETWORK.EXPLORER_TRANSACTION}${hash}`;
}

export function getExplorerToken(name) {
    const contract = getContract(name);

    return (
        NETWORK.EXPLORER_TOKEN +
        normalizeAddress(contract.address)
    );
}

// ============================================================
// 18. REGISTERED ADDRESS VALIDATION
// ============================================================

export function isRegisteredContract(address) {
    if (!isValidAddress(address)) {
        return false;
    }

    const normalized = address.toLowerCase();

    const tokenMatch = Object.values(CONTRACTS).some(
        contract =>
            contract.address.toLowerCase() === normalized
    );

    if (tokenMatch) {
        return true;
    }

    return Object.values(SMART_CONTRACTS).some(
        contract =>
            isValidAddress(contract.address) &&
            contract.address.toLowerCase() === normalized
    );
}

// ============================================================
// 19. CONFIGURATION VERSION
// ============================================================

export function getRegistryConfigVersion() {
    return APP_CONFIG.configVersion;
}

// ============================================================
// 20. DEFAULT EXPORT
// ============================================================

export default deepFreeze({
    NETWORK,
    CONTRACTS,
    NATIVE_TOKENS,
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
    getNativeToken,
    getAllNativeTokens,
    getSmartContract,
    getRegisteredContractAddress,
    getExplorerAddress,
    getExplorerTransaction,
    getExplorerToken,
    isRegisteredContract,
    getRegistryConfigVersion
});
