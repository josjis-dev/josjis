import {
    isValidUrl,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

/**
 * Validate Reown AppKit configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateAppKit(config) {
    const appKit = config?.appKit;

    if (
        !isPlainObject(appKit) ||
        typeof appKit.projectId !== "string" ||
        !/^[a-fA-F0-9]{32}$/.test(appKit.projectId) ||
        appKit.network !== config.network?.rpcNetwork
    ) {
        throw new Error(
            "Invalid AppKit project or network configuration."
        );
    }

    if (
        typeof appKit.enableReconnect !== "boolean" ||
        typeof appKit.enableAnalytics !== "boolean"
    ) {
        throw new Error(
            "Invalid AppKit feature configuration."
        );
    }

    const metadata = appKit.metadata;

    if (
        !isPlainObject(metadata) ||
        !isNonEmptyString(metadata.name) ||
        !isNonEmptyString(metadata.description) ||
        !isValidUrl(metadata.url)
    ) {
        throw new Error(
            "Invalid AppKit metadata."
        );
    }

    if (
        !Array.isArray(metadata.icons) ||
        metadata.icons.length === 0 ||
        !metadata.icons.every(
            (url) => isValidUrl(url)
        )
    ) {
        throw new Error(
            "Invalid AppKit metadata icons."
        );
    }

    const metadataUrl = metadata.url.replace(/\/+$/, "");
    const websiteUrl = config.app?.websiteUrl?.replace(/\/+$/, "");

    if (
        !websiteUrl ||
        metadataUrl !== websiteUrl
    ) {
        throw new Error(
            "AppKit metadata URL does not match website URL."
        );
    }

    return true;
}

export default validateAppKit;
