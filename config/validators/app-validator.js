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

/**
 * Validate application information.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateApp(config) {
    const app = config?.app;

    if (
        !isPlainObject(app) ||
        !isNonEmptyString(app.name) ||
        !isNonEmptyString(app.description) ||
        !VALID_ENVIRONMENTS.has(app.environment) ||
        !isNonEmptyString(app.tagline) ||
        app.defaultTokenSymbol !== "JJS" ||
        !isValidUrl(app.websiteUrl)
    ) {
        throw new Error(
            "Invalid application configuration."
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
