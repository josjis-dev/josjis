import {
    isValidUrl,
    isPositiveInteger,
    isNonNegativeInteger,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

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
        !isPositiveInteger(rpc.timeout)
    ) {
        throw new Error(
            "Invalid RPC configuration."
        );
    }

    const enabledEndpoints = rpc.endpoints.filter(
        (endpoint) =>
            isPlainObject(endpoint) &&
            endpoint.enabled === true
    );

    if (enabledEndpoints.length === 0) {
        throw new Error(
            "No enabled RPC endpoint is available."
        );
    }

    const names = new Set();
    const priorities = new Set();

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

    for (const key of [
        "retryAttempts",
        "retryDelay",
        "healthCheckInterval",
        "failureThreshold",
        "cooldownPeriod"
    ]) {
        if (
            rpc[key] !== undefined &&
            !isNonNegativeInteger(rpc[key])
        ) {
            throw new Error(
                `Invalid RPC setting: ${key}.`
            );
        }
    }

    if (
        rpc.retryAttempts !== undefined &&
        rpc.retryAttempts > 10
    ) {
        throw new Error(
            "RPC retry attempts exceed the allowed limit."
        );
    }

    return true;
}

export default validateRPC;
