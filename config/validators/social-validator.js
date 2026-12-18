import {
    isValidUrl,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate social media links.
 *
 * An empty social object is allowed.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateSocial(config) {
    if (config?.social === undefined) {
        return true;
    }

    if (!isPlainObject(config.social)) {
        throw new Error(
            "Invalid social configuration."
        );
    }

    for (const [key, url] of Object.entries(config.social)) {
        if (!isValidUrl(url)) {
            throw new Error(
                `Invalid social link: ${key}.`
            );
        }
    }

    return true;
}

export default validateSocial;
