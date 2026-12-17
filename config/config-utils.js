
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CONFIGURATION UTILITIES
 * FILE: config/config-utils.js
 * ============================================================
 *
 * PURPOSE:
 * Provides reusable utility functions for the centralized
 * JosJis configuration system.
 *
 * RESPONSIBILITIES:
 * - Remove documentation-only properties.
 * - Create immutable configuration objects.
 * - Parse and compare semantic versions.
 * - Validate blockchain addresses.
 * - Validate URLs, dates, and primitive values.
 * - Provide asynchronous delay utilities.
 *
 * ============================================================
 */

/**
 * Remove documentation-only properties recursively.
 *
 * Properties starting with "_" are excluded.
 * Original objects remain unchanged.
 */
export function removeDocumentationProperties(value) {
    if (Array.isArray(value)) {
        return value.map(removeDocumentationProperties);
    }

    if (value !== null && typeof value === "object") {
        const result = {};

        for (const [key, item] of Object.entries(value)) {
            if (key.startsWith("_")) {
                continue;
            }

            result[key] = removeDocumentationProperties(item);
        }

        return result;
    }

    return value;
}

/**
 * Create an immutable object recursively.
 */
export function deepFreeze(value, visited = new WeakSet()) {
    if (
        value === null ||
        typeof value !== "object" ||
        Object.isFrozen(value) ||
        visited.has(value)
    ) {
        return value;
    }

    visited.add(value);

    for (const item of Object.values(value)) {
        deepFreeze(item, visited);
    }

    return Object.freeze(value);
}

/**
 * Parse and validate a semantic version.
 *
 * Supported format: MAJOR.MINOR.PATCH
 */
export function parseVersion(version) {
    if (
        typeof version !== "string" ||
        !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
    ) {
        throw new Error("Invalid semantic version.");
    }

    const parts = version.split(".").map(Number);

    if (parts.some((part) => !Number.isSafeInteger(part))) {
        throw new Error("Semantic version contains invalid numbers.");
    }

    return parts;
}

/**
 * Compare two semantic version strings.
 *
 * Returns:
 * -1 when version A is lower.
 *  0 when versions are equal.
 *  1 when version A is higher.
 */
export function compareVersions(versionA, versionB) {
    const a = parseVersion(versionA);
    const b = parseVersion(versionB);

    for (let index = 0; index < 3; index++) {
        if (a[index] > b[index]) {
            return 1;
        }

        if (a[index] < b[index]) {
            return -1;
        }
    }

    return 0;
}

/**
 * Validate an Ethereum-compatible address.
 *
 * Zero address is rejected by default.
 */
export function isValidAddress(address, allowZero = false) {
    if (
        typeof address !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(address)
    ) {
        return false;
    }

    if (
        !allowZero &&
        /^0x0{40}$/i.test(address)
    ) {
        return false;
    }

    return true;
}

/**
 * Validate an HTTP or HTTPS URL.
 *
 * HTTPS is required by default.
 */
export function isValidUrl(
    value,
    allowedProtocols = ["https:"]
) {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            allowedProtocols.includes(url.protocol) &&
            Boolean(url.hostname)
        );
    } catch {
        return false;
    }
}

/**
 * Validate a positive safe integer.
 */
export function isPositiveInteger(value) {
    return Number.isSafeInteger(value) && value > 0;
}

/**
 * Validate required text values.
 */
export function isNonEmptyString(value) {
    return (
        typeof value === "string" &&
        value.trim().length > 0
    );
}

/**
 * Validate a non-negative safe integer.
 */
export function isNonNegativeInteger(value) {
    return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Validate an integer within a specified range.
 */
export function isIntegerInRange(value, minimum, maximum) {
    return (
        Number.isSafeInteger(value) &&
        value >= minimum &&
        value <= maximum
    );
}

/**
 * Validate a real calendar date using YYYY-MM-DD format.
 */
export function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime())) {
        return false;
    }

    return date.toISOString().slice(0, 10) === value;
}

/**
 * Validate a plain object.
 */
export function isPlainObject(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return (
        prototype === Object.prototype ||
        prototype === null
    );
}

/**
 * Wait for a specified number of milliseconds.
 */
export function wait(milliseconds) {
    if (
        !Number.isFinite(milliseconds) ||
        milliseconds < 0
    ) {
        return Promise.reject(
            new Error("Invalid delay duration.")
        );
    }

    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

/**
 * Get a nested object value using a dot-separated path.
 *
 * Returns the fallback when the path does not exist.
 */
export function getNestedValue(
    object,
    path,
    fallback = undefined
) {
    if (
        object === null ||
        typeof object !== "object" ||
        typeof path !== "string" ||
        !path.trim()
    ) {
        return fallback;
    }

    const result = path.split(".").reduce(
        (current, key) => {
            if (
                current === null ||
                current === undefined ||
                !Object.prototype.hasOwnProperty.call(current, key)
            ) {
                return undefined;
            }

            return current[key];
        },
        object
    );

    return result === undefined ? fallback : result;
}

/**
 * Normalize a blockchain address for comparison.
 */
export function normalizeAddress(address) {
    if (!isValidAddress(address, true)) {
        throw new Error("Invalid blockchain address.");
    }

    return address.toLowerCase();
}

/**
 * Check whether two blockchain addresses are equal.
 */
export function addressesEqual(addressA, addressB) {
    if (
        !isValidAddress(addressA, true) ||
        !isValidAddress(addressB, true)
    ) {
        return false;
    }

    return (
        addressA.toLowerCase() ===
        addressB.toLowerCase()
    );
}
