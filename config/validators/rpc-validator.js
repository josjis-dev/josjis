import {
    isValidUrl,
    isPositiveInteger,
    isNonNegativeInteger,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

const RPC_LIMITS = Object.freeze({
    retryAttempts: 10,
    timeout: 120000,
    retryDelay: 300000,
    healthCheckInterval: 3600000,
    failureThreshold: 100,
    cooldownPeriod: 3600000
});

const OPTIONAL_SETTINGS = Object.freeze([
    "retryAttempts",
    "retryDelay",
    "healthCheckInterval",
    "failureThreshold",
    "cooldownPeriod"
]);

/**
 * Validate RPC configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateRPC(config) {
    const rpc = config?.rpc;

    if (
        !isPlainObject(rpc) ||
        !Array.isArray(rpc.endpoints) ||
        rpc.endpoints.length === 0 ||
        !isPositiveInteger(rpc.timeout) ||
        rpc.timeout > RPC_LIMITS.timeout
    ) {
        throw new Error(
            "Invalid RPC configuration."
        );
    }

    const names = new Set();
    const priorities = new Set();
    let enabledCount = 0;

    for (const endpoint of rpc.endpoints) {
        if (
            !isPlainObject(endpoint) ||
            !isNonEmptyString(endpoint.name) ||
            !isValidUrl(endpoint.url) ||
            typeof endpoint.enabled !== "boolean"
        ) {
            throw new Error(
                "Invalid RPC endpoint."
            );
        }

        const normalizedName = endpoint.name
            .trim()
            .toLowerCase();

        if (names.has(normalizedName)) {
            throw new Error(
                "Duplicate RPC endpoint name."
            );
        }

        names.add(normalizedName);

        if (endpoint.enabled) {
            enabledCount++;
        }

        if (endpoint.priority !== undefined) {
            if (!isPositiveInteger(endpoint.priority)) {
                throw new Error(
                    "Invalid RPC endpoint priority."
                );
            }

            if (priorities.has(endpoint.priority)) {
                throw new Error(
                    "Duplicate RPC endpoint priority."
                );
            }

            priorities.add(endpoint.priority);
        }
    }

    if (enabledCount === 0) {
        throw new Error(
            "No enabled RPC endpoint is available."
        );
    }

    for (const key of OPTIONAL_SETTINGS) {
        const value = rpc[key];

        if (value === undefined) {
            continue;
        }

        if (!isNonNegativeInteger(value)) {
            throw new Error(
                `Invalid RPC setting: ${key}.`
            );
        }

        if (
            RPC_LIMITS[key] !== undefined &&
            value > RPC_LIMITS[key]
        ) {
            throw new Error(
                `RPC setting exceeds the allowed limit: ${key}.`
            );
        }
    }

    return true;
}

export default validateRPC;
