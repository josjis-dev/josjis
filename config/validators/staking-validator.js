import {
    isValidAddress,
    isPositiveInteger,
    isPlainObject,
    addressesEqual
} from "../config-utils.js";

const STAKING_LIMITS = Object.freeze({
    autoRefresh: 3600000,
    logChunkSize: 10000,
    eventScanOverlap: 1000,
    eventScanConcurrency: 20,
    positionBatchSize: 100,
    cacheDuration: 3600000,
    confirmations: 100,
    transactionTimeout: 600000
});

/**
 * Validate staking configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateStaking(config) {
    if (config?.staking === undefined) {
        return true;
    }

    const staking = config.staking;

    if (
        !isPlainObject(staking) ||
        !isValidAddress(staking.contractAddress) ||
        !isPlainObject(config.contracts) ||
        !isValidAddress(config.contracts.JJS_STAKING) ||
        !addressesEqual(
            staking.contractAddress,
            config.contracts.JJS_STAKING
        )
    ) {
        throw new Error(
            "Invalid staking contract configuration."
        );
    }

    const requiredSettings = [
        "deploymentBlock",
        "autoRefresh",
        "logChunkSize",
        "positionBatchSize",
        "cacheDuration"
    ];

    for (const key of requiredSettings) {
        const value = staking[key];

        if (!isPositiveInteger(value)) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }

        const limit = STAKING_LIMITS[key];

        if (limit !== undefined && value > limit) {
            throw new Error(
                `Staking setting exceeds the allowed limit: ${key}.`
            );
        }
    }

    const optionalSettings = [
        "eventScanOverlap",
        "eventScanConcurrency"
    ];

    for (const key of optionalSettings) {
        const value = staking[key];

        if (value === undefined) {
            continue;
        }

        if (
            !isPositiveInteger(value) ||
            value > STAKING_LIMITS[key]
        ) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }
    }

    const transaction = staking.transaction;

    if (
        !isPlainObject(transaction) ||
        !isPositiveInteger(transaction.confirmations) ||
        transaction.confirmations > STAKING_LIMITS.confirmations ||
        !isPositiveInteger(transaction.timeout) ||
        transaction.timeout > STAKING_LIMITS.transactionTimeout
    ) {
        throw new Error(
            "Invalid staking transaction configuration."
        );
    }

    return true;
}

export default validateStaking;
