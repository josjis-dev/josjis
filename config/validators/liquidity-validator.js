import {
    isValidAddress,
    isPositiveInteger,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate liquidity configuration.
 *
 * This validates PoolKey structure and configuration consistency.
 * It does not calculate or cryptographically verify the PoolId.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateLiquidity(config) {
    if (config?.liquidity === undefined) {
        return true;
    }

    const liquidity = config.liquidity;

    if (
        !isPlainObject(liquidity) ||
        liquidity.chainId !== config.network?.chainId ||
        !isValidAddress(liquidity.poolManager) ||
        !isValidAddress(liquidity.reservesLens) ||
        !/^0x[a-fA-F0-9]{64}$/.test(
            liquidity.expectedPoolId || ""
        ) ||
        !isPositiveInteger(liquidity.refreshInterval)
    ) {
        throw new Error(
            "Invalid liquidity configuration."
        );
    }

    const poolKey = liquidity.poolKey;

    if (
        !isPlainObject(poolKey) ||
        !isValidAddress(poolKey.currency0) ||
        !isValidAddress(poolKey.currency1) ||
        !isValidAddress(poolKey.hooks, true) ||
        !Number.isSafeInteger(poolKey.fee) ||
        poolKey.fee < 0 ||
        poolKey.fee > 1000000 ||
        !Number.isSafeInteger(poolKey.tickSpacing) ||
        poolKey.tickSpacing <= 0 ||
        poolKey.tickSpacing > 32767
    ) {
        throw new Error(
            "Invalid liquidity pool key."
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
        !isPlainObject(config.tokens) ||
        !isPlainObject(config.tokens.JJS) ||
        !isPlainObject(config.tokens.USDT0) ||
        !isValidAddress(config.tokens.JJS.address) ||
        !isValidAddress(config.tokens.USDT0.address)
    ) {
        throw new Error(
            "Invalid liquidity token configuration."
        );
    }

    const expectedCurrencies = [
        config.tokens.JJS.address.toLowerCase(),
        config.tokens.USDT0.address.toLowerCase()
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
