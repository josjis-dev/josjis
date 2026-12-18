import {
    isValidUrl,
    isPositiveInteger,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

const VALID_ENVIRONMENTS = new Set([
    "development",
    "staging",
    "production"
]);

const REQUIRED_STRING_FIELDS = Object.freeze([
    "name",
    "description",
    "tagline"
]);

/**
 * Validate application information.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateApp(config) {
    if (!isPlainObject(config)) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    const app = config.app;

    if (!isPlainObject(app)) {
        throw new Error(
            "Application settings are missing."
        );
    }

    for (const field of REQUIRED_STRING_FIELDS) {
        if (!isNonEmptyString(app[field])) {
            throw new Error(
                `Invalid application setting: ${field}.`
            );
        }
    }

    if (!VALID_ENVIRONMENTS.has(app.environment)) {
        throw new Error(
            "Invalid application environment."
        );
    }

    if (app.defaultTokenSymbol !== "JJS") {
        throw new Error(
            "Invalid default application token symbol."
        );
    }

    if (!isValidUrl(app.websiteUrl, ["https:"])) {
        throw new Error(
            "Invalid application website URL."
        );
    }

    if (!isPositiveInteger(app.defaultChainId)) {
        throw new Error(
            "Invalid default application chain ID."
        );
    }

    return true;
}

export default validateApp;
