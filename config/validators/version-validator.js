import {
    CONFIG_SCHEMA_VERSION
} from "../config-schema.js";

import {
    parseVersion,
    compareVersions,
    isNonEmptyString,
    isValidDate,
    isPlainObject
} from "../config-utils.js";

export const DEFAULT_LOADER_VERSION = "1.1.0";

const VERSION_KEYS = Object.freeze([
    "schemaVersion",
    "configVersion",
    "minimumLoaderVersion",
    "updatedAt"
]);

const ALLOWED_OPTIONS = Object.freeze([
    "loaderVersion"
]);

/**
 * Resolve and validate the configuration loader version.
 *
 * @param {Object} options
 * @returns {string}
 */
export function resolveLoaderVersion(options = {}) {
    if (!isPlainObject(options)) {
        throw new Error(
            "Invalid configuration validation options."
        );
    }

    for (const key of Object.keys(options)) {
        if (!ALLOWED_OPTIONS.includes(key)) {
            throw new Error(
                `Unknown validation option: ${key}.`
            );
        }
    }

    const loaderVersion = Object.prototype.hasOwnProperty.call(
        options,
        "loaderVersion"
    )
        ? options.loaderVersion
        : DEFAULT_LOADER_VERSION;

    if (!isNonEmptyString(loaderVersion)) {
        throw new Error(
            "Invalid configuration loader version."
        );
    }

    try {
        parseVersion(loaderVersion);
    } catch {
        throw new Error(
            "Invalid configuration loader version."
        );
    }

    return loaderVersion;
}

/**
 * Validate configuration version metadata.
 *
 * @param {Object} config
 * @param {Object} version
 * @param {string} loaderVersion
 * @returns {boolean}
 */
export function validateVersion(
    config,
    version,
    loaderVersion
) {
    if (!isPlainObject(config)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (!isPlainObject(version)) {
        throw new Error(
            "Invalid configuration version metadata."
        );
    }

    if (!isNonEmptyString(loaderVersion)) {
        throw new Error(
            "Invalid configuration loader version."
        );
    }

    try {
        parseVersion(loaderVersion);
    } catch {
        throw new Error(
            "Invalid configuration loader version."
        );
    }

    for (const key of Object.keys(version)) {
        if (!VERSION_KEYS.includes(key)) {
            throw new Error(
                `Unknown version metadata property: ${key}.`
            );
        }
    }

    if (
        !Number.isSafeInteger(version.schemaVersion) ||
        version.schemaVersion !== CONFIG_SCHEMA_VERSION
    ) {
        throw new Error(
            "Unsupported configuration schema version."
        );
    }

    if (
        !isNonEmptyString(version.configVersion) ||
        !isNonEmptyString(version.minimumLoaderVersion)
    ) {
        throw new Error(
            "Configuration version metadata is incomplete."
        );
    }

    try {
        parseVersion(version.configVersion);
        parseVersion(version.minimumLoaderVersion);
    } catch {
        throw new Error(
            "Invalid configuration version metadata."
        );
    }

    if (
        config.schemaVersion !== version.schemaVersion
    ) {
        throw new Error(
            "Configuration schema version mismatch."
        );
    }

    if (
        config.configVersion !== version.configVersion
    ) {
        throw new Error(
            "Configuration version mismatch between files."
        );
    }

    if (
        compareVersions(
            loaderVersion,
            version.minimumLoaderVersion
        ) < 0
    ) {
        throw new Error(
            "This configuration requires a newer configuration loader."
        );
    }

    if (!isValidDate(version.updatedAt)) {
        throw new Error(
            "Invalid configuration update date."
        );
    }

    if (config.updatedAt !== version.updatedAt) {
        throw new Error(
            "Configuration update dates do not match."
        );
    }

    return true;
}

export default validateVersion;
