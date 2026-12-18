/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: CONFIGURATION UTILITIES
 * FILE: config/config-utils.js
 * ============================================================
 *
 * PURPOSE:
 * Provides reusable utility functions for the centralized
 * JosJis configuration system.
 *
 * ============================================================
 */

/**
 * Remove documentation-only properties recursively.
 *
 * Properties starting with "_" are excluded.
 *
 * @param {*} value
 * @returns {*}
 */
export function removeDocumentationProperties(value) {
    if (Array.isArray(value)) {
        return value.map(removeDocumentationProperties);
    }

    if (!isPlainObject(value)) {
        return value;
    }

    const result = Object.create(null);

    for (const [key, item] of Object.entries(value)) {
        if (key.startsWith("_")) {
            continue;
        }

        Object.defineProperty(result, key, {
            value: removeDocumentationProperties(item),
            enumerable: true,
            configurable: true,
            writable: true
        });
    }

    return result;
}

/**
 * Deep-freeze an object and all nested objects.
 *
 * Handles circular references and symbol properties.
 *
 * @param {*} value
 * @param {WeakSet} visited
 * @returns {*}
 */
export function deepFreeze(value, visited = new WeakSet()) {
    if (
        value === null ||
        (typeof value !== "object" &&
            typeof value !== "function")
    ) {
        return value;
    }

    if (!(visited instanceof WeakSet)) {
        throw new TypeError("Invalid deep-freeze tracking object.");
    }

    if (visited.has(value)) {
        return value;
    }

    visited.add(value);

    for (const key of Reflect.ownKeys(value)) {
        const descriptor = Object.getOwnPropertyDescriptor(
            value,
            key
        );

        if (descriptor && "value" in descriptor) {
            deepFreeze(descriptor.value, visited);
        }
    }

    if (!Object.isFrozen(value)) {
        Object.freeze(value);
    }

    return value;
}

/**
 * Parse a semantic version string.
 *
 * Supported format:
 * MAJOR.MINOR.PATCH
 *
 * @param {string} version
 * @returns {{ major: number, minor: number, patch: number }}
 */
export function parseVersion(version) {
    if (typeof version !== "string") {
        throw new Error("Version must be a string.");
    }

    const match = version.match(
        /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
    );

    if (!match) {
        throw new Error(
            `Invalid semantic version: ${version}.`
        );
    }

    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);

    if (
        !Number.isSafeInteger(major) ||
        !Number.isSafeInteger(minor) ||
        !Number.isSafeInteger(patch)
    ) {
        throw new Error(
            `Semantic version contains an unsafe integer: ${version}.`
        );
    }

    return { major, minor, patch };
}

/**
 * Compare two semantic versions.
 *
 * @param {string} versionA
 * @param {string} versionB
 * @returns {number}
 */
export function compareVersions(versionA, versionB) {
    const a = parseVersion(versionA);
    const b = parseVersion(versionB);

    if (a.major !== b.major) {
        return a.major > b.major ? 1 : -1;
    }

    if (a.minor !== b.minor) {
        return a.minor > b.minor ? 1 : -1;
    }

    if (a.patch !== b.patch) {
        return a.patch > b.patch ? 1 : -1;
    }

    return 0;
}

/**
 * Validate an Ethereum-compatible address.
 *
 * Checks hexadecimal format and rejects the zero address
 * unless explicitly allowed.
 *
 * This does not perform EIP-55 checksum validation.
 *
 * @param {*} address
 * @param {boolean} allowZero
 * @returns {boolean}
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
 * Validate an absolute URL.
 *
 * @param {*} value
 * @param {string[]} allowedProtocols
 * @returns {boolean}
 */
export function isValidUrl(
    value,
    allowedProtocols = ["https:"]
) {
    if (
        typeof value !== "string" ||
        value.length === 0 ||
        value !== value.trim() ||
        !Array.isArray(allowedProtocols) ||
        allowedProtocols.length === 0
    ) {
        return false;
    }

    const normalizedProtocols = [];

    for (const protocol of allowedProtocols) {
        if (
            typeof protocol !== "string" ||
            !/^[a-z][a-z0-9+.-]*:$/i.test(protocol)
        ) {
            return false;
        }

        normalizedProtocols.push(
            protocol.toLowerCase()
        );
    }

    try {
        const url = new URL(value);

        return (
            normalizedProtocols.includes(url.protocol) &&
            Boolean(url.hostname) &&
            !url.username &&
            !url.password
        );
    } catch {
        return false;
    }
}

/**
 * Check whether a value is a positive safe integer.
 *
 * @param {*} value
 * @returns {boolean}
 */
export function isPositiveInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value > 0
    );
}

/**
 * Check whether a value is a non-negative safe integer.
 *
 * @param {*} value
 * @returns {boolean}
 */
export function isNonNegativeInteger(value) {
    return (
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

/**
 * Check whether a value is an integer within a range.
 *
 * @param {*} value
 * @param {number} minimum
 * @param {number} maximum
 * @returns {boolean}
 */
export function isIntegerInRange(
    value,
    minimum,
    maximum
) {
    return (
        Number.isSafeInteger(value) &&
        Number.isFinite(minimum) &&
        Number.isFinite(maximum) &&
        minimum <= maximum &&
        value >= minimum &&
        value <= maximum
    );
}

/**
 * Check whether a value is a non-empty string.
 *
 * @param {*} value
 * @returns {boolean}
 */
export function isNonEmptyString(value) {
    return (
        typeof value === "string" &&
        value.trim().length > 0
    );
}

/**
 * Validate a calendar date in YYYY-MM-DD format.
 *
 * @param {*} value
 * @returns {boolean}
 */
export function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const [year, month, day] = value
        .split("-")
        .map(Number);

    const date = new Date(0);

    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);

    return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
    );
}

/**
 * Check whether a value is a plain object.
 *
 * @param {*} value
 * @returns {boolean}
 */
export function isPlainObject(value) {
    if (
        value === null ||
        typeof value !== "object"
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
 * Wait for a specified duration.
 *
 * @param {number} milliseconds
 * @returns {Promise<void>}
 */
export function wait(milliseconds) {
    if (
        !Number.isSafeInteger(milliseconds) ||
        milliseconds < 0
    ) {
        return Promise.reject(
            new Error("Invalid wait duration.")
        );
    }

    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

/**
 * Get a nested value using a dot-separated path.
 *
 * Unsafe property names are rejected.
 *
 * @param {Object} object
 * @param {string} path
 * @param {*} fallback
 * @returns {*}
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
        path.trim() === ""
    ) {
        return fallback;
    }

    const keys = path.split(".");

    const blockedKeys = new Set([
        "__proto__",
        "prototype",
        "constructor"
    ]);

    if (
        keys.some(
            key =>
                key.length === 0 ||
                blockedKeys.has(key)
        )
    ) {
        return fallback;
    }

    let current = object;

    for (const key of keys) {
        if (
            current === null ||
            (typeof current !== "object" &&
                typeof current !== "function") ||
            !Object.prototype.hasOwnProperty.call(
                current,
                key
            )
        ) {
            return fallback;
        }

        current = current[key];
    }

    return current === undefined
        ? fallback
        : current;
}

/**
 * Normalize an Ethereum-compatible address.
 *
 * @param {*} address
 * @returns {string|null}
 */
export function normalizeAddress(address) {
    if (!isValidAddress(address, true)) {
        return null;
    }

    return address.toLowerCase();
}

/**
 * Compare two Ethereum-compatible addresses.
 *
 * @param {*} addressA
 * @param {*} addressB
 * @returns {boolean}
 */
export function addressesEqual(addressA, addressB) {
    const normalizedA = normalizeAddress(addressA);
    const normalizedB = normalizeAddress(addressB);

    if (
        normalizedA === null ||
        normalizedB === null
    ) {
        return false;
    }

    return normalizedA === normalizedB;
}

/**
 * Export utility collection.
 */
export const ConfigUtils = Object.freeze({
    removeDocumentationProperties,
    deepFreeze,
    parseVersion,
    compareVersions,
    isValidAddress,
    isValidUrl,
    isPositiveInteger,
    isNonNegativeInteger,
    isIntegerInRange,
    isNonEmptyString,
    isValidDate,
    isPlainObject,
    wait,
    getNestedValue,
    normalizeAddress,
    addressesEqual
});

export default ConfigUtils;
