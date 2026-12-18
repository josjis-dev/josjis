import {
    isValidUrl,
    isPositiveInteger,
    isNonNegativeInteger,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate blockchain network configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateNetwork(config) {
    const network = config?.network;

    if (
        !isPlainObject(network) ||
        !isPositiveInteger(network.chainId) ||
        !isNonEmptyString(network.chainHex) ||
        !/^0x[0-9a-f]+$/i.test(network.chainHex) ||
        !isNonEmptyString(network.name) ||
        !isNonEmptyString(network.rpcNetwork)
    ) {
        throw new Error(
            "Invalid blockchain network configuration."
        );
    }

    let hexChainId;

    try {
        hexChainId = BigInt(network.chainHex);
    } catch {
        throw new Error(
            "Invalid network chain ID hexadecimal value."
        );
    }

    if (
        hexChainId <= 0n ||
        hexChainId !== BigInt(network.chainId)
    ) {
        throw new Error(
            "Network chain ID and hexadecimal value do not match."
        );
    }

    const nativeCurrency = network.nativeCurrency;

    if (
        !isPlainObject(nativeCurrency) ||
        !isNonEmptyString(nativeCurrency.name) ||
        !isNonEmptyString(nativeCurrency.symbol) ||
        !isNonNegativeInteger(nativeCurrency.decimals) ||
        nativeCurrency.decimals > 255
    ) {
        throw new Error(
            "Invalid native currency configuration."
        );
    }

    const explorer = network.explorer;

    if (
        !isPlainObject(explorer) ||
        !isNonEmptyString(explorer.name) ||
        !isValidUrl(explorer.baseUrl) ||
        !isValidUrl(explorer.addressUrl) ||
        !isValidUrl(explorer.tokenUrl) ||
        !isValidUrl(explorer.transactionUrl)
    ) {
        throw new Error(
            "Invalid blockchain explorer configuration."
        );
    }

    const baseUrl = explorer.baseUrl.replace(/\/+$/, "");

    for (const key of [
        "addressUrl",
        "tokenUrl",
        "transactionUrl"
    ]) {
        const url = explorer[key];

        if (
            !url.startsWith(`${baseUrl}/`) ||
            url.length <= baseUrl.length + 1
        ) {
            throw new Error(
                `Explorer URL does not match base URL: ${key}.`
            );
        }
    }

    if (
        !isPlainObject(config.app) ||
        config.app.defaultChainId !== network.chainId
    ) {
        throw new Error(
            "Application and network chain IDs do not match."
        );
    }

    return true;
}

export default validateNetwork;
