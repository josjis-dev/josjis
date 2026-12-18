import {
    isValidAddress,
    isPlainObject
} from "../config-utils.js";

const REQUIRED_CONTRACTS = Object.freeze([
    "JJS_TOKEN",
    "JJS_STAKING"
]);

const OPTIONAL_CONTRACTS = Object.freeze([
    "JJS_LOCKER",
    "JJS_LIQUIDITY"
]);

/**
 * Validate smart contract configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateContracts(config) {
    const contracts = config?.contracts;

    if (!isPlainObject(contracts)) {
        throw new Error(
            "Contract configuration is missing or invalid."
        );
    }

    for (const key of REQUIRED_CONTRACTS) {
        const address = contracts[key];

        if (!isValidAddress(address)) {
            throw new Error(
                `Invalid required contract address: ${key}.`
            );
        }
    }

    for (const key of OPTIONAL_CONTRACTS) {
        const address = contracts[key];

        if (
            address !== null &&
            address !== undefined &&
            !isValidAddress(address)
        ) {
            throw new Error(
                `Invalid optional contract address: ${key}.`
            );
        }
    }

    return true;
}

export default validateContracts;
