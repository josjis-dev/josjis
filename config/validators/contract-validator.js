import {
    isValidAddress,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate smart contract addresses.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateContracts(config) {
    const contracts = config?.contracts;

    if (!isPlainObject(contracts)) {
        throw new Error(
            "Contract configuration is missing."
        );
    }

    if (
        !isValidAddress(contracts.JJS_TOKEN) ||
        !isValidAddress(contracts.JJS_STAKING)
    ) {
        throw new Error(
            "Invalid required contract address."
        );
    }

    for (const key of [
        "JJS_LOCKER",
        "JJS_LIQUIDITY"
    ]) {
        if (
            contracts[key] !== null &&
            contracts[key] !== undefined &&
            !isValidAddress(contracts[key])
        ) {
            throw new Error(
                `Invalid contract address: ${key}.`
            );
        }
    }

    return true;
}

export default validateContracts;
