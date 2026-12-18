import {
    isValidAddress,
    isNonEmptyString,
    isPlainObject,
    addressesEqual
} from "../config-utils.js";

/**
 * Validate token metadata and contract consistency.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateTokens(config) {
    const tokens = config?.tokens;

    if (!isPlainObject(tokens)) {
        throw new Error(
            "Token configuration is missing."
        );
    }

    for (const symbol of [
        "JJS",
        "USDT0",
        "POL"
    ]) {
        const token = tokens[symbol];

        if (
            !isPlainObject(token) ||
            token.symbol !== symbol ||
            !isNonEmptyString(token.name) ||
            !Number.isSafeInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(
                `Invalid token metadata: ${symbol}.`
            );
        }

        if (token.standard === "NATIVE") {
            if (token.address !== null) {
                throw new Error(
                    `Native token address must be null: ${symbol}.`
                );
            }
        } else if (token.standard === "ERC20") {
            if (!isValidAddress(token.address)) {
                throw new Error(
                    `Invalid ERC-20 address: ${symbol}.`
                );
            }
        } else {
            throw new Error(
                `Unsupported token standard: ${symbol}.`
            );
        }
    }

    if (
        tokens.JJS.standard !== "ERC20" ||
        tokens.USDT0.standard !== "ERC20" ||
        tokens.POL.standard !== "NATIVE"
    ) {
        throw new Error(
            "Token standards do not match the expected configuration."
        );
    }

    if (
        !isPlainObject(config.contracts) ||
        !isValidAddress(config.contracts.JJS_TOKEN) ||
        !addressesEqual(
            tokens.JJS.address,
            config.contracts.JJS_TOKEN
        )
    ) {
        throw new Error(
            "JJS token address mismatch."
        );
    }

    if (
        !isPlainObject(config.network?.nativeCurrency) ||
        tokens.POL.symbol !== config.network.nativeCurrency.symbol ||
        tokens.POL.decimals !== config.network.nativeCurrency.decimals
    ) {
        throw new Error(
            "Native token metadata mismatch."
        );
    }

    if (
        addressesEqual(
            tokens.JJS.address,
            tokens.USDT0.address
        )
    ) {
        throw new Error(
            "JJS and USDT0 cannot use the same contract address."
        );
    }

    return true;
}

export default validateTokens;
