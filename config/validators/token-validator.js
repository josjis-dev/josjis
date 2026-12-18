import {
    isValidAddress,
    isNonEmptyString,
    isPlainObject,
    addressesEqual
} from "../config-utils.js";

const REQUIRED_TOKENS = Object.freeze([
    "JJS",
    "USDT0",
    "POL"
]);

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

    for (const symbol of REQUIRED_TOKENS) {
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

            continue;
        }

        if (token.standard === "ERC20") {
            if (!isValidAddress(token.address)) {
                throw new Error(
                    `Invalid ERC-20 address: ${symbol}.`
                );
            }

            continue;
        }

        throw new Error(
            `Unsupported token standard: ${symbol}.`
        );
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

    const contracts = config.contracts;

    if (
        !isPlainObject(contracts) ||
        !isValidAddress(contracts.JJS_TOKEN) ||
        !addressesEqual(
            tokens.JJS.address,
            contracts.JJS_TOKEN
        )
    ) {
        throw new Error(
            "JJS token address mismatch."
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

    const nativeCurrency = config.network?.nativeCurrency;

    if (
        !isPlainObject(nativeCurrency) ||
        tokens.POL.symbol !== nativeCurrency.symbol ||
        tokens.POL.decimals !== nativeCurrency.decimals
    ) {
        throw new Error(
            "Native token metadata mismatch."
        );
    }

    return true;
}

export default validateTokens;
