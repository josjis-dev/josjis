/**
 * ============================================================
 * PROJECT: josjis
 * MODULE: CONFIGURATION VALIDATOR
 * FILE: config/config-validator.js
 * ============================================================
 *
 * PURPOSE:
 * Coordinates configuration validation using modular validators.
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

    // Validate configuration structure.
    validateSchema(
        config,
        CONFIG_SCHEMA
    );

    // Validate configuration version compatibility.
    validateVersion(
        config,
        version,
        loaderVersion
    );

    // Validate application settings.
    validateApp(config);

    // Validate blockchain network.
    validateNetwork(config);

    // Validate RPC endpoints and settings.
    validateRPC(config);

    // Validate smart contract addresses.
    validateContracts(config);

    // Validate token metadata and consistency.
    validateTokens(config);

    // Validate external dependencies.
    validateDependencies(config);

    // Validate staking configuration.
    validateStaking(config);

    // Validate liquidity configuration.
    validateLiquidity(config);

    // Validate donation configuration.
    validateDonations(config);

    // Validate Reown AppKit configuration.
    validateAppKit(config);

    // Validate social links.
    validateSocial(config);

    return true;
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
            error: error instanceof Error
                ? error.message
                : "Unknown configuration validation error."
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
