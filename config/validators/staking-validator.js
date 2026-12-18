import {
    isValidAddress,
    isPositiveInteger,
    isPlainObject,
    addressesEqual
} from "../config-utils.js";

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

    for (const key of [
        "deploymentBlock",
        "autoRefresh",
        "logChunkSize",
        "positionBatchSize",
        "cacheDuration"
    ]) {
        if (!isPositiveInteger(staking[key])) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }
    }

    for (const key of [
        "eventScanOverlap",
        "eventScanConcurrency"
    ]) {
        if (
            staking[key] !== undefined &&
            !isPositiveInteger(staking[key])
        ) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }
    }

    if (
        staking.eventScanConcurrency !== undefined &&
        staking.eventScanConcurrency > 20
    ) {
        throw new Error(
            "Staking event scan concurrency exceeds the allowed limit."
        );
    }

    if (
        !isPlainObject(staking.transaction) ||
        !isPositiveInteger(staking.transaction.confirmations) ||
        !isPositiveInteger(staking.transaction.timeout)
    ) {
        throw new Error(
            "Invalid staking transaction configuration."
        );
    }

    return true;
}

export default validateStaking;
