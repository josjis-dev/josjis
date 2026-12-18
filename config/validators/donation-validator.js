import {
    isValidAddress,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate donation configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateDonations(config) {
    if (config?.donations === undefined) {
        return true;
    }

    const donations = config.donations;

    if (
        !isPlainObject(donations) ||
        !isValidAddress(donations.walletAddress) ||
        !Array.isArray(donations.supportedTokens) ||
        donations.supportedTokens.length === 0 ||
        !isPlainObject(config.tokens)
    ) {
        throw new Error(
            "Invalid donation configuration."
        );
    }

    const uniqueTokens = new Set();

    for (const symbol of donations.supportedTokens) {
        if (
            !isNonEmptyString(symbol) ||
            !Object.prototype.hasOwnProperty.call(
                config.tokens,
                symbol
            ) ||
            uniqueTokens.has(symbol)
        ) {
            throw new Error(
                `Unsupported or duplicate donation token: ${symbol}.`
            );
        }

        uniqueTokens.add(symbol);
    }

    return true;
}

export default validateDonations;
