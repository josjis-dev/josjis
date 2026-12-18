/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: CONFIGURATION VALIDATOR
 * FILE: config/config-validator.js
 * ============================================================
 *
 * PURPOSE:
 * Coordinates validation of the complete application
 * configuration using dedicated validation modules.
 *
 * ============================================================
 */

import {
    CONFIG_SCHEMA,
    CONFIG_SCHEMA_VERSION
} from "./config-schema.js";

import {
    removeDocumentationProperties,
    isPlainObject
} from "./config-utils.js";

import {
    validateSchema
} from "./validators/schema-validator.js";

import {
    resolveLoaderVersion,
    validateVersion
} from "./validators/version-validator.js";

import {
    validateApp
} from "./validators/app-validator.js";

import {
    validateNetwork
} from "./validators/network-validator.js";

import {
    validateRPC
} from "./validators/rpc-validator.js";

import {
    validateContracts
} from "./validators/contract-validator.js";

import {
    validateTokens
} from "./validators/token-validator.js";

import {
    validateDependencies
} from "./validators/dependency-validator.js";

import {
    validateStaking
} from "./validators/staking-validator.js";

import {
    validateLiquidity
} from "./validators/liquidity-validator.js";

import {
    validateDonations
} from "./validators/donation-validator.js";

import {
    validateAppKit
} from "./validators/appkit-validator.js";

import {
    validateSocial
} from "./validators/social-validator.js";

/**
 * Validate the complete application configuration.
 *
 * @param {Object} rawConfig
 * @param {Object} rawVersion
 * @param {Object} options
 * @returns {boolean}
 */
export function validateConfig(
    rawConfig,
    rawVersion,
    options = {}
) {
    if (!isPlainObject(rawConfig)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (!isPlainObject(rawVersion)) {
        throw new Error(
            "Invalid configuration version metadata."
        );
    }

    if (!isPlainObject(options)) {
        throw new Error(
            "Invalid configuration validation options."
        );
    }

    const loaderVersion = resolveLoaderVersion(options);

    const config = removeDocumentationProperties(
        rawConfig
    );

    const version = removeDocumentationProperties(
        rawVersion
    );

    if (
        !isPlainObject(config) ||
        !isPlainObject(version)
    ) {
        throw new Error(
            "Unable to normalize configuration data."
        );
    }

    validateSchema(
        config,
        CONFIG_SCHEMA
    );

    validateVersion(
        config,
        version,
        loaderVersion
    );

    validateApp(config);

    validateNetwork(config);

    validateRPC(config);

    validateContracts(config);

    validateTokens(config);

    validateDependencies(config);

    validateStaking(config);

    validateLiquidity(config);

    validateDonations(config);

    validateAppKit(config);

    validateSocial(config);

    return true;
}

/**
 * Convert an unknown validation error into a safe message.
 *
 * @param {*} error
 * @returns {string}
 */
function getValidationErrorMessage(error) {
    if (
        error instanceof Error &&
        typeof error.message === "string" &&
        error.message.trim().length > 0
    ) {
        return error.message;
    }

    return "Unknown configuration validation error.";
}

/**
 * Validate configuration without throwing an error.
 *
 * @param {Object} config
 * @param {Object} version
 * @param {Object} options
 * @returns {{ valid: boolean, error: string | null }}
 */
export function checkConfig(
    config,
    version,
    options = {}
) {
    try {
        validateConfig(
            config,
            version,
            options
        );

        return {
            valid: true,
            error: null
        };
    } catch (error) {
        return {
            valid: false,
            error: getValidationErrorMessage(error)
        };
    }
}

/**
 * Export schema metadata.
 */
export {
    CONFIG_SCHEMA,
    CONFIG_SCHEMA_VERSION
};

export default validateConfig;
