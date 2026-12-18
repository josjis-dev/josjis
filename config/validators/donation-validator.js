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
    if (!isPlainObject(config)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (config.donations === undefined) {
        return true;
    }

    const donations = config.donations;

    if (!isPlainObject(donations)) {
        throw new Error(
            "Invalid donation configuration."
        );
    }

    if (!isValidAddress(donations.walletAddress)) {
        throw new Error(
            "Invalid donation wallet address."
        );
    }

    if (
        !Array.isArray(donations.supportedTokens) ||
        donations.supportedTokens.length === 0
    ) {
        throw new Error(
            "Donation supported tokens must be a non-empty array."
        );
    }

    if (!isPlainObject(config.tokens)) {
        throw new Error(
            "Token configuration is missing for donations."
        );
    }

    const uniqueTokens = new Set();

    for (const symbol of donations.supportedTokens) {
        if (!isNonEmptyString(symbol)) {
            throw new Error(
                "Invalid donation token symbol."
            );
        }

        if (
            !Object.prototype.hasOwnProperty.call(
                config.tokens,
                symbol
            )
        ) {
            throw new Error(
                `Unsupported donation token: ${symbol}.`
            );
        }

        if (uniqueTokens.has(symbol)) {
            throw new Error(
                `Duplicate donation token: ${symbol}.`
            );
        }

        const token = config.tokens[symbol];

        if (
            !isPlainObject(token) ||
            token.symbol !== symbol
        ) {
            throw new Error(
                `Invalid token configuration for donation: ${symbol}.`
            );
        }

        uniqueTokens.add(symbol);
    }

    return true;
}

export default validateDonations;
