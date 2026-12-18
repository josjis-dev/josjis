import {
    parseVersion,
    isValidUrl,
    isNonEmptyString,
    isPlainObject
} from "../config-utils.js";

const EXPECTED_DEPENDENCIES = Object.freeze({
    ethers: {
        name: "Ethers.js",
        package: "ethers"
    },
    reownAppKit: {
        name: "Reown AppKit",
        package: "@reown/appkit"
    },
    reownEthersAdapter: {
        name: "Reown Ethers Adapter",
        package: "@reown/appkit-adapter-ethers"
    }
});

const ALLOWED_HOSTS = Object.freeze([
    "esm.sh"
]);

/**
 * Validate external dependency configuration.
 *
 * @param {Object} config
 * @returns {boolean}
 */
export function validateDependencies(config) {
    const dependencies = config?.dependencies;

    if (!isPlainObject(dependencies)) {
        throw new Error(
            "Dependency configuration is missing."
        );
    }

    for (const [key, expected] of Object.entries(
        EXPECTED_DEPENDENCIES
    )) {
        const dependency = dependencies[key];

        if (
            !isPlainObject(dependency) ||
            dependency.name !== expected.name ||
            !isNonEmptyString(dependency.version) ||
            !isNonEmptyString(dependency.source) ||
            !isValidUrl(dependency.source)
        ) {
            throw new Error(
                `Invalid dependency configuration: ${key}.`
            );
        }

        let version;

        try {
            version = parseVersion(dependency.version);
        } catch {
            throw new Error(
                `Invalid dependency version: ${key}.`
            );
        }

        if (!version) {
            throw new Error(
                `Invalid dependency version: ${key}.`
            );
        }

        let sourceUrl;

        try {
            sourceUrl = new URL(dependency.source);
        } catch {
            throw new Error(
                `Invalid dependency source URL: ${key}.`
            );
        }

        const expectedPath =
            `/${expected.package}@${dependency.version}`;

        if (
            sourceUrl.protocol !== "https:" ||
            !ALLOWED_HOSTS.includes(sourceUrl.hostname) ||
            sourceUrl.pathname !== expectedPath &&
            !sourceUrl.pathname.startsWith(
                `${expectedPath}/`
            ) ||
            sourceUrl.username ||
            sourceUrl.password ||
            sourceUrl.search ||
            sourceUrl.hash
        ) {
            throw new Error(
                `Dependency source and version mismatch: ${key}.`
            );
        }
    }

    if (
        dependencies.reownAppKit.version !==
        dependencies.reownEthersAdapter.version
    ) {
        throw new Error(
            "Reown AppKit and Ethers Adapter versions must match."
        );
    }

    return true;
}

export default validateDependencies;
