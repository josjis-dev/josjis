import {
    isValidAddress,
    isPositiveInteger,
    isPlainObject
} from "../config-utils.js";

const LIQUIDITY_LIMITS = Object.freeze({
    chainId: 137,
    maxFee: 1000000,
    maxTickSpacing: 32767,
    refreshInterval: 3600000
});

const POOL_ID_PATTERN = /^0x[a-fA-F0-9]{64}$/;
const ZERO_POOL_ID = `0x${"0".repeat(64)}`;

/**
 * Validate liquidity configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateLiquidity(config) {
    if (!isPlainObject(config)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (config.liquidity === undefined) {
        return true;
    }

    const liquidity = config.liquidity;
    const network = config.network;
    const tokens = config.tokens;

    if (
        !isPlainObject(liquidity) ||
        !isPlainObject(network)
    ) {
        throw new Error(
            "Invalid liquidity configuration."
        );
    }

    if (
        !isPositiveInteger(network.chainId) ||
        network.chainId !== LIQUIDITY_LIMITS.chainId ||
        !isPositiveInteger(liquidity.chainId) ||
        liquidity.chainId !== LIQUIDITY_LIMITS.chainId ||
        liquidity.chainId !== network.chainId
    ) {
        throw new Error(
            "Liquidity configuration requires Polygon Mainnet."
        );
    }

    if (
        !isValidAddress(liquidity.poolManager) ||
        !isValidAddress(liquidity.reservesLens)
    ) {
        throw new Error(
            "Invalid liquidity contract address."
        );
    }

    if (
        liquidity.poolManager.toLowerCase() ===
        liquidity.reservesLens.toLowerCase()
    ) {
        throw new Error(
            "Pool manager and reserves lens addresses must be different."
        );
    }

    if (
        typeof liquidity.expectedPoolId !== "string" ||
        !POOL_ID_PATTERN.test(liquidity.expectedPoolId) ||
        liquidity.expectedPoolId.toLowerCase() === ZERO_POOL_ID
    ) {
        throw new Error(
            "Invalid liquidity pool ID."
        );
    }

    if (
        !isPositiveInteger(liquidity.refreshInterval) ||
        liquidity.refreshInterval > LIQUIDITY_LIMITS.refreshInterval
    ) {
        throw new Error(
            "Invalid liquidity refresh interval."
        );
    }

    const poolKey = liquidity.poolKey;

    if (!isPlainObject(poolKey)) {
        throw new Error(
            "Invalid liquidity pool key."
        );
    }

    if (
        !isValidAddress(poolKey.currency0) ||
        !isValidAddress(poolKey.currency1) ||
        !isValidAddress(poolKey.hooks, true)
    ) {
        throw new Error(
            "Invalid liquidity pool currency or hooks address."
        );
    }

    if (
        !Number.isSafeInteger(poolKey.fee) ||
        poolKey.fee < 0 ||
        poolKey.fee > LIQUIDITY_LIMITS.maxFee
    ) {
        throw new Error(
            "Invalid liquidity pool fee."
        );
    }

    if (
        !Number.isSafeInteger(poolKey.tickSpacing) ||
        poolKey.tickSpacing <= 0 ||
        poolKey.tickSpacing > LIQUIDITY_LIMITS.maxTickSpacing
    ) {
        throw new Error(
            "Invalid liquidity pool tick spacing."
        );
    }

    const currency0 = poolKey.currency0.toLowerCase();
    const currency1 = poolKey.currency1.toLowerCase();

    if (currency0 === currency1) {
        throw new Error(
            "Liquidity pool currencies must be different."
        );
    }

    if (currency0 > currency1) {
        throw new Error(
            "Liquidity pool currencies must be sorted in ascending address order."
        );
    }

    if (
        !isPlainObject(tokens) ||
        !isPlainObject(tokens.JJS) ||
        !isPlainObject(tokens.USDT0)
    ) {
        throw new Error(
            "Invalid liquidity token configuration."
        );
    }

    if (
        !isValidAddress(tokens.JJS.address) ||
        !isValidAddress(tokens.USDT0.address)
    ) {
        throw new Error(
            "Invalid liquidity token address."
        );
    }

    const jjsAddress = tokens.JJS.address.toLowerCase();
    const usdt0Address = tokens.USDT0.address.toLowerCase();

    if (jjsAddress === usdt0Address) {
        throw new Error(
            "Liquidity token addresses must be different."
        );
    }

    const expectedCurrencies = [
        jjsAddress,
        usdt0Address
    ].sort();

    if (
        currency0 !== expectedCurrencies[0] ||
        currency1 !== expectedCurrencies[1]
    ) {
        throw new Error(
            "Liquidity pool token configuration mismatch."
        );
    }

    return true;
}

export default validateLiquidity;
