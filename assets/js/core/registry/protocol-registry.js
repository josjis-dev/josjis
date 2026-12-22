
import {
    configReady,
    getConfig
} from "../../../../config/config-loader.js";

import {
    isPlainObject,
    isPositiveInteger,
    isNonNegativeInteger,
    isValidAddress,
    addressesEqual,
    validateRequiredAddress,
    validateUrl,
    hasOwn,
    deepFreeze
} from "./validators.js";

import { NETWORK } from "./network-registry.js";

import {
    CONTRACTS,
    NATIVE_TOKENS,
    NATIVE_TOKEN
} from "./token-registry.js";

await configReady;

const APP_CONFIG = getConfig();

if (!isPlainObject(APP_CONFIG)) {
    throw new Error(
        "Protocol configuration is unavailable."
    );
}

// Staking configuration

const STAKING_CONFIG = APP_CONFIG.staking;

if (
    !isPlainObject(STAKING_CONFIG) ||
    !isPlainObject(STAKING_CONFIG.transaction)
) {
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

// Liquidity configuration

const LIQUIDITY_CONFIG = APP_CONFIG.liquidity;
const POOL_KEY_CONFIG = LIQUIDITY_CONFIG?.poolKey;

if (
    !isPlainObject(LIQUIDITY_CONFIG) ||
    !isPlainObject(POOL_KEY_CONFIG)
) {
    throw new Error(
        "Liquidity pool key configuration is incomplete."
    );
}

if (LIQUIDITY_CONFIG.chainId !== NETWORK.CHAIN_ID) {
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
    POOL_KEY_CONFIG.currency0.toLowerCase() >=
    POOL_KEY_CONFIG.currency1.toLowerCase()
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

if (!isValidAddress(POOL_KEY_CONFIG.hooks, true)) {
    throw new Error(
        "Invalid liquidity pool hooks address."
    );
}

const configuredJJS = APP_CONFIG.tokens?.JJS?.address;
const configuredUSDT0 = APP_CONFIG.tokens?.USDT0?.address;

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

// Dependency configuration

const DEPENDENCY_CONFIG = APP_CONFIG.dependencies;

if (!isPlainObject(DEPENDENCY_CONFIG)) {
    throw new Error(
        "Dependency configuration is unavailable."
    );
}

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

// AppKit configuration

const APPKIT_SOURCE_CONFIG = APP_CONFIG.appKit;

if (
    !isPlainObject(APPKIT_SOURCE_CONFIG) ||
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

// RPC configuration

const RPC_SOURCE_CONFIG = APP_CONFIG.rpc;

if (
    !isPlainObject(RPC_SOURCE_CONFIG) ||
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

// Donation configuration

const DONATION_SOURCE_CONFIG = APP_CONFIG.donations;

if (!isPlainObject(DONATION_SOURCE_CONFIG)) {
    throw new Error(
        "Donation configuration is unavailable."
    );
}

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

export function getProtocolConfigVersion() {
    return APP_CONFIG.configVersion;
}

export default deepFreeze({
    STAKING,
    LIQUIDITY,
    NATIVE_TOKEN,
    DEPENDENCIES,
    APPKIT_CONFIG,
    RPC_CONFIG,
    DONATION_CONFIG,
    getProtocolConfigVersion
});
