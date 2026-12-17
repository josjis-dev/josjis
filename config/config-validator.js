
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CONFIGURATION VALIDATOR
 * FILE: config/config-validator.js
 * ============================================================
 *
 * PURPOSE:
 * Validates the structure, metadata, compatibility, and
 * business rules of the centralized JosJis configuration.
 *
 * RESPONSIBILITIES:
 * - Validate configuration against the local schema.
 * - Validate configuration version compatibility.
 * - Validate Polygon network settings.
 * - Validate RPC endpoints and dependencies.
 * - Validate contract addresses and token metadata.
 * - Validate staking and liquidity settings.
 * - Validate donation, AppKit, and social settings.
 *
 * ============================================================
 */

import {
    CONFIG_SCHEMA,
    CONFIG_SCHEMA_VERSION
} from "./config-schema.js";

import {
    removeDocumentationProperties,
    parseVersion,
    compareVersions,
    isValidAddress,
    isValidUrl,
    isPositiveInteger,
    isNonEmptyString,
    isValidDate,
    isPlainObject,
    addressesEqual
} from "./config-utils.js";

/**
 * Default loader version.
 *
 * Keep synchronized with config-loader.js.
 */
const DEFAULT_LOADER_VERSION = "1.1.0";

/**
 * Expected Polygon Mainnet configuration.
 */
const EXPECTED_NETWORK = Object.freeze({
    name: "Polygon Mainnet",
    chainId: 137,
    chainHex: "0x89",
    rpcNetwork: "polygon",
    nativeCurrency: {
        name: "POL",
        symbol: "POL",
        decimals: 18
    }
});

/**
 * Expected external dependencies.
 */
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

/**
 * Create a schema validation error.
 *
 * @param {string} path
 * @param {string} message
 */
function schemaError(path, message) {
    throw new Error(
        `Configuration schema error at "${path}": ${message}`
    );
}

/**
 * Resolve a local JSON schema reference.
 *
 * @param {Object} rootSchema
 * @param {string} reference
 * @returns {Object}
 */
function resolveSchemaReference(rootSchema, reference) {
    if (
        typeof reference !== "string" ||
        !reference.startsWith("#/")
    ) {
        throw new Error(
            "Unsupported schema reference."
        );
    }

    const parts = reference
        .slice(2)
        .split("/")
        .map((part) =>
            part.replace(/~1/g, "/").replace(/~0/g, "~")
        );

    return parts.reduce((current, key) => {
        if (
            current === null ||
            typeof current !== "object" ||
            !Object.prototype.hasOwnProperty.call(current, key)
        ) {
            throw new Error(
                `Unresolved schema reference: ${reference}.`
            );
        }

        return current[key];
    }, rootSchema);
}

/**
 * Check a value against a supported schema type.
 *
 * @param {*} value
 * @param {string} type
 * @returns {boolean}
 */
function matchesType(value, type) {
    switch (type) {
        case "object":
            return isPlainObject(value);

        case "array":
            return Array.isArray(value);

        case "string":
            return typeof value === "string";

        case "integer":
            return Number.isSafeInteger(value);

        case "number":
            return typeof value === "number" &&
                Number.isFinite(value);

        case "boolean":
            return typeof value === "boolean";

        case "null":
            return value === null;

        default:
            return false;
    }
}

/**
 * Validate a supported schema format.
 *
 * @param {*} value
 * @param {string} format
 * @returns {boolean}
 */
function matchesFormat(value, format) {
    if (typeof value !== "string") {
        return false;
    }

    switch (format) {
        case "uri":
            return isValidUrl(value, [
                "https:",
                "http:"
            ]);

        case "date":
            return isValidDate(value);

        default:
            throw new Error(
                `Unsupported schema format: ${format}.`
            );
    }
}

/**
 * Validate a value against the local schema.
 *
 * Supported schema keywords:
 * - $ref
 * - anyOf
 * - type
 * - const
 * - enum
 * - minLength
 * - maxLength
 * - pattern
 * - format
 * - minimum
 * - maximum
 * - minItems
 * - maxItems
 * - uniqueItems
 * - items
 * - required
 * - properties
 * - additionalProperties
 *
 * This is a project-specific schema evaluator,
 * not a complete JSON Schema implementation.
 *
 * @param {*} value
 * @param {Object} schema
 * @param {Object} rootSchema
 * @param {string} path
 */
function validateSchemaValue(
    value,
    schema,
    rootSchema,
    path = "$"
) {
    if (!isPlainObject(schema)) {
        schemaError(
            path,
            "Invalid schema definition."
        );
    }

    const supportedKeywords = new Set([
        "$ref",
        "anyOf",
        "type",
        "const",
        "enum",
        "minLength",
        "maxLength",
        "pattern",
        "format",
        "minimum",
        "maximum",
        "minItems",
        "maxItems",
        "uniqueItems",
        "items",
        "required",
        "properties",
        "additionalProperties"
    ]);

    for (const key of Object.keys(schema)) {
        if (!supportedKeywords.has(key)) {
            throw new Error(
                `Unsupported schema keyword: ${key}.`
            );
        }
    }

    if (schema.$ref !== undefined) {
        const referencedSchema = resolveSchemaReference(
            rootSchema,
            schema.$ref
        );

        validateSchemaValue(
            value,
            referencedSchema,
            rootSchema,
            path
        );

        return;
    }

    if (schema.anyOf !== undefined) {
        if (
            !Array.isArray(schema.anyOf) ||
            schema.anyOf.length === 0
        ) {
            schemaError(
                path,
                "Invalid anyOf schema definition."
            );
        }

        let matched = false;

        for (const alternative of schema.anyOf) {
            try {
                validateSchemaValue(
                    value,
                    alternative,
                    rootSchema,
                    path
                );

                matched = true;
                break;

            } catch {
                // Continue checking other alternatives.
            }
        }

        if (!matched) {
            schemaError(
                path,
                "Value does not match any allowed schema."
            );
        }

        return;
    }

    if (schema.type !== undefined) {
        const types = Array.isArray(schema.type)
            ? schema.type
            : [schema.type];

        if (
            types.length === 0 ||
            !types.every((type) =>
                [
                    "object",
                    "array",
                    "string",
                    "integer",
                    "number",
                    "boolean",
                    "null"
                ].includes(type)
            )
        ) {
            schemaError(
                path,
                "Invalid schema type definition."
            );
        }

        if (
            !types.some((type) =>
                matchesType(value, type)
            )
        ) {
            schemaError(
                path,
                `Expected type: ${types.join(" or ")}.`
            );
        }
    }

    if (
        Object.prototype.hasOwnProperty.call(
            schema,
            "const"
        ) &&
        value !== schema.const
    ) {
        schemaError(
            path,
            "Value does not match the required constant."
        );
    }

    if (
        schema.enum !== undefined &&
        (
            !Array.isArray(schema.enum) ||
            !schema.enum.includes(value)
        )
    ) {
        schemaError(
            path,
            "Value is not included in the allowed values."
        );
    }

    if (typeof value === "string") {
        if (
            schema.minLength !== undefined &&
            value.length < schema.minLength
        ) {
            schemaError(
                path,
                "String is shorter than the minimum length."
            );
        }

        if (
            schema.maxLength !== undefined &&
            value.length > schema.maxLength
        ) {
            schemaError(
                path,
                "String exceeds the maximum length."
            );
        }

        if (schema.pattern !== undefined) {
            let pattern;

            try {
                pattern = new RegExp(schema.pattern);
            } catch {
                schemaError(
                    path,
                    "Invalid schema pattern."
                );
            }

            if (!pattern.test(value)) {
                schemaError(
                    path,
                    "String does not match the required pattern."
                );
            }
        }

        if (
            schema.format !== undefined &&
            !matchesFormat(value, schema.format)
        ) {
            schemaError(
                path,
                `Invalid ${schema.format} value.`
            );
        }
    }

    if (typeof value === "number") {
        if (
            schema.minimum !== undefined &&
            value < schema.minimum
        ) {
            schemaError(
                path,
                "Number is below the minimum value."
            );
        }

        if (
            schema.maximum !== undefined &&
            value > schema.maximum
        ) {
            schemaError(
                path,
                "Number exceeds the maximum value."
            );
        }
    }

    if (Array.isArray(value)) {
        if (
            schema.minItems !== undefined &&
            value.length < schema.minItems
        ) {
            schemaError(
                path,
                "Array contains too few items."
            );
        }

        if (
            schema.maxItems !== undefined &&
            value.length > schema.maxItems
        ) {
            schemaError(
                path,
                "Array contains too many items."
            );
        }

        if (schema.uniqueItems === true) {
            const serialized = value.map((item) =>
                JSON.stringify(item)
            );

            if (
                new Set(serialized).size !==
                serialized.length
            ) {
                schemaError(
                    path,
                    "Array contains duplicate items."
                );
            }
        }

        if (schema.items !== undefined) {
            value.forEach((item, index) => {
                validateSchemaValue(
                    item,
                    schema.items,
                    rootSchema,
                    `${path}[${index}]`
                );
            });
        }
    }

    if (isPlainObject(value)) {
        if (schema.required !== undefined) {
            if (!Array.isArray(schema.required)) {
                schemaError(
                    path,
                    "Invalid required properties definition."
                );
            }

            for (const key of schema.required) {
                if (
                    !Object.prototype.hasOwnProperty.call(
                        value,
                        key
                    )
                ) {
                    schemaError(
                        `${path}.${key}`,
                        "Required property is missing."
                    );
                }
            }
        }

        if (schema.properties !== undefined) {
            if (!isPlainObject(schema.properties)) {
                schemaError(
                    path,
                    "Invalid properties definition."
                );
            }

            for (const [key, propertySchema] of Object.entries(
                schema.properties
            )) {
                if (
                    Object.prototype.hasOwnProperty.call(
                        value,
                        key
                    )
                ) {
                    validateSchemaValue(
                        value[key],
                        propertySchema,
                        rootSchema,
                        `${path}.${key}`
                    );
                }
            }
        }

        if (schema.additionalProperties === false) {
            const allowedProperties = new Set(
                Object.keys(schema.properties || {})
            );

            for (const key of Object.keys(value)) {
                if (!allowedProperties.has(key)) {
                    schemaError(
                        `${path}.${key}`,
                        "Additional property is not allowed."
                    );
                }
            }
        }
    }
}

/**
 * Validate version metadata.
 *
 * @param {Object} config
 * @param {Object} version
 * @param {string} loaderVersion
 */
function validateVersion(
    config,
    version,
    loaderVersion
) {
    if (!isPlainObject(version)) {
        throw new Error(
            "Invalid configuration version metadata."
        );
    }

    const allowedKeys = new Set([
        "schemaVersion",
        "configVersion",
        "minimumLoaderVersion",
        "updatedAt"
    ]);

    for (const key of Object.keys(version)) {
        if (!allowedKeys.has(key)) {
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

    parseVersion(version.configVersion);
    parseVersion(version.minimumLoaderVersion);
    parseVersion(loaderVersion);

    if (config.schemaVersion !== version.schemaVersion) {
        throw new Error(
            "Configuration schema version mismatch."
        );
    }

    if (config.configVersion !== version.configVersion) {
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

    if (
        config.updatedAt !== undefined &&
        config.updatedAt !== version.updatedAt
    ) {
        throw new Error(
            "Configuration update dates do not match."
        );
    }
}

/**
 * Validate application information.
 *
 * @param {Object} config
 */
function validateApp(config) {
    const app = config.app;

    if (
        !isPlainObject(app) ||
        !isNonEmptyString(app.name) ||
        !isNonEmptyString(app.description) ||
        !isNonEmptyString(app.environment) ||
        !isNonEmptyString(app.tagline) ||
        app.defaultTokenSymbol !== "JJS" ||
        !isValidUrl(app.websiteUrl)
    ) {
        throw new Error(
            "Invalid application configuration."
        );
    }

    if (
        app.defaultChainId !== EXPECTED_NETWORK.chainId
    ) {
        throw new Error(
            "Invalid default application chain ID."
        );
    }
}

/**
 * Validate Polygon network configuration.
 *
 * @param {Object} config
 */
function validateNetwork(config) {
    const network = config.network;

    if (
        !isPlainObject(network) ||
        network.chainId !== EXPECTED_NETWORK.chainId ||
        network.chainHex !== EXPECTED_NETWORK.chainHex ||
        network.name !== EXPECTED_NETWORK.name ||
        network.rpcNetwork !== EXPECTED_NETWORK.rpcNetwork
    ) {
        throw new Error(
            "Invalid Polygon Mainnet configuration."
        );
    }

    const nativeCurrency = network.nativeCurrency;

    if (
        !isPlainObject(nativeCurrency) ||
        nativeCurrency.name !== EXPECTED_NETWORK.nativeCurrency.name ||
        nativeCurrency.symbol !== EXPECTED_NETWORK.nativeCurrency.symbol ||
        nativeCurrency.decimals !== EXPECTED_NETWORK.nativeCurrency.decimals
    ) {
        throw new Error(
            "Invalid Polygon native currency configuration."
        );
    }

    const explorer = network.explorer;

    if (
        !isPlainObject(explorer) ||
        !isNonEmptyString(explorer.name) ||
        !isValidUrl(explorer.baseUrl) ||
        !isValidUrl(explorer.addressUrl) ||
        !isValidUrl(explorer.tokenUrl) ||
        !isValidUrl(explorer.transactionUrl)
    ) {
        throw new Error(
            "Invalid blockchain explorer configuration."
        );
    }

    if (
        config.app.defaultChainId !== network.chainId
    ) {
        throw new Error(
            "Application and network chain IDs do not match."
        );
    }
}

/**
 * Validate RPC configuration.
 *
 * @param {Object} config
 */
function validateRPC(config) {
    const rpc = config.rpc;

    if (
        !isPlainObject(rpc) ||
        !Array.isArray(rpc.endpoints) ||
        rpc.endpoints.length === 0 ||
        !isPositiveInteger(rpc.timeout)
    ) {
        throw new Error(
            "Invalid RPC configuration."
        );
    }

    const enabledEndpoints = rpc.endpoints.filter(
        (endpoint) =>
            isPlainObject(endpoint) &&
            endpoint.enabled === true
    );

    if (enabledEndpoints.length === 0) {
        throw new Error(
            "No enabled RPC endpoint is available."
        );
    }

    const names = new Set();
    const priorities = new Set();

    for (const endpoint of rpc.endpoints) {
        if (
            !isPlainObject(endpoint) ||
            !isNonEmptyString(endpoint.name) ||
            !isValidUrl(endpoint.url) ||
            typeof endpoint.enabled !== "boolean"
        ) {
            throw new Error(
                "Invalid RPC endpoint."
            );
        }

        if (names.has(endpoint.name)) {
            throw new Error(
                "Duplicate RPC endpoint name."
            );
        }

        names.add(endpoint.name);

        if (endpoint.priority !== undefined) {
            if (!isPositiveInteger(endpoint.priority)) {
                throw new Error(
                    "Invalid RPC endpoint priority."
                );
            }

            if (priorities.has(endpoint.priority)) {
                throw new Error(
                    "Duplicate RPC endpoint priority."
                );
            }

            priorities.add(endpoint.priority);
        }
    }

    for (const key of [
        "retryAttempts",
        "retryDelay",
        "healthCheckInterval",
        "failureThreshold",
        "cooldownPeriod"
    ]) {
        if (
            rpc[key] !== undefined &&
            (
                !Number.isSafeInteger(rpc[key]) ||
                rpc[key] < 0
            )
        ) {
            throw new Error(
                `Invalid RPC setting: ${key}.`
            );
        }
    }
}

/**
 * Validate smart contract addresses.
 *
 * @param {Object} config
 */
function validateContracts(config) {
    const contracts = config.contracts;

    if (!isPlainObject(contracts)) {
        throw new Error(
            "Contract configuration is missing."
        );
    }

    if (
        !isValidAddress(contracts.JJS_TOKEN) ||
        !isValidAddress(contracts.JJS_STAKING)
    ) {
        throw new Error(
            "Invalid required contract address."
        );
    }

    for (const key of [
        "JJS_LOCKER",
        "JJS_LIQUIDITY"
    ]) {
        if (
            contracts[key] !== undefined &&
            contracts[key] !== null &&
            !isValidAddress(contracts[key])
        ) {
            throw new Error(
                `Invalid contract address: ${key}.`
            );
        }
    }
}

/**
 * Validate token metadata and contract consistency.
 *
 * @param {Object} config
 */
function validateTokens(config) {
    const tokens = config.tokens;

    if (!isPlainObject(tokens)) {
        throw new Error(
            "Token configuration is missing."
        );
    }

    for (const symbol of [
        "JJS",
        "USDT0",
        "POL"
    ]) {
        const token = tokens[symbol];

        if (
            !isPlainObject(token) ||
            token.symbol !== symbol ||
            !isNonEmptyString(token.name) ||
            !Number.isInteger(token.decimals) ||
            token.decimals < 0 ||
            token.decimals > 255
        ) {
            throw new Error(
                `Invalid token metadata: ${symbol}.`
            );
        }

        if (token.standard === "NATIVE") {
            if (token.address !== null) {
                throw new Error(
                    "Native token address must be null."
                );
            }
        } else if (
            token.standard === "ERC20" &&
            !isValidAddress(token.address)
        ) {
            throw new Error(
                `Invalid ERC-20 address: ${symbol}.`
            );
        } else if (token.standard !== "ERC20") {
            throw new Error(
                `Unsupported token standard: ${symbol}.`
            );
        }
    }

    if (
        tokens.JJS.standard !== "ERC20" ||
        tokens.USDT0.standard !== "ERC20" ||
        tokens.POL.standard !== "NATIVE"
    ) {
        throw new Error(
            "Token standards do not match the expected configuration."
        );
    }

    if (!addressesEqual(
        tokens.JJS.address,
        config.contracts.JJS_TOKEN
    )) {
        throw new Error(
            "JJS token address mismatch."
        );
    }

    if (
        tokens.POL.symbol !== config.network.nativeCurrency.symbol ||
        tokens.POL.decimals !== config.network.nativeCurrency.decimals
    ) {
        throw new Error(
            "Native token metadata mismatch."
        );
    }
}

/**
 * Validate external dependency configuration.
 *
 * @param {Object} config
 */
function validateDependencies(config) {
    const dependencies = config.dependencies;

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
            !isValidUrl(dependency.source)
        ) {
            throw new Error(
                `Invalid dependency configuration: ${key}.`
            );
        }

        parseVersion(dependency.version);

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
            sourceUrl.hostname !== "esm.sh" ||
            (
                sourceUrl.pathname !== expectedPath &&
                !sourceUrl.pathname.startsWith(
                    `${expectedPath}/`
                )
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
}

/**
 * Validate staking configuration.
 *
 * @param {Object} config
 */
function validateStaking(config) {
    if (config.staking === undefined) {
        return;
    }

    const staking = config.staking;

    if (
        !isPlainObject(staking) ||
        !isValidAddress(staking.contractAddress) ||
        !addressesEqual(
            staking.contractAddress,
            config.contracts.JJS_STAKING
        )
    ) {
        throw new Error(
            "Invalid staking contract configuration."
        );
    }

    for (const key of [
        "deploymentBlock",
        "autoRefresh",
        "logChunkSize",
        "positionBatchSize",
        "cacheDuration"
    ]) {
        if (!isPositiveInteger(staking[key])) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }
    }

    for (const key of [
        "eventScanOverlap",
        "eventScanConcurrency"
    ]) {
        if (
            staking[key] !== undefined &&
            !isPositiveInteger(staking[key])
        ) {
            throw new Error(
                `Invalid staking setting: ${key}.`
            );
        }
    }

    if (
        !isPlainObject(staking.transaction) ||
        !isPositiveInteger(staking.transaction.confirmations) ||
        !isPositiveInteger(staking.transaction.timeout)
    ) {
        throw new Error(
            "Invalid staking transaction configuration."
        );
    }
}

/**
 * Validate liquidity configuration.
 *
 * @param {Object} config
 */
function validateLiquidity(config) {
    if (config.liquidity === undefined) {
        return;
    }

    const liquidity = config.liquidity;
    const poolKey = liquidity?.poolKey;

    if (
        !isPlainObject(liquidity) ||
        liquidity.chainId !== config.network.chainId ||
        !isValidAddress(liquidity.poolManager) ||
        !isValidAddress(liquidity.reservesLens) ||
        !/^0x[a-fA-F0-9]{64}$/.test(
            liquidity.expectedPoolId || ""
        )
    ) {
        throw new Error(
            "Invalid liquidity configuration."
        );
    }

    if (
        !isPlainObject(poolKey) ||
        !isValidAddress(poolKey.currency0) ||
        !isValidAddress(poolKey.currency1) ||
        !isValidAddress(poolKey.hooks, true) ||
        !Number.isSafeInteger(poolKey.fee) ||
        poolKey.fee < 0 ||
        poolKey.fee > 1000000 ||
        !isPositiveInteger(poolKey.tickSpacing)
    ) {
        throw new Error(
            "Invalid liquidity pool key."
        );
    }

    const currencies = [
        poolKey.currency0.toLowerCase(),
        poolKey.currency1.toLowerCase()
    ];

    if (
        currencies[0] === currencies[1] ||
        !currencies.includes(
            config.tokens.JJS.address.toLowerCase()
        ) ||
        !currencies.includes(
            config.tokens.USDT0.address.toLowerCase()
        )
    ) {
        throw new Error(
            "Liquidity pool token configuration mismatch."
        );
    }

    if (!isPositiveInteger(liquidity.refreshInterval)) {
        throw new Error(
            "Invalid liquidity refresh interval."
        );
    }
}

/**
 * Validate donation configuration.
 *
 * @param {Object} config
 */
function validateDonations(config) {
    if (config.donations === undefined) {
        return;
    }

    const donations = config.donations;

    if (
        !isPlainObject(donations) ||
        !isValidAddress(donations.walletAddress) ||
        !Array.isArray(donations.supportedTokens) ||
        donations.supportedTokens.length === 0
    ) {
        throw new Error(
            "Invalid donation configuration."
        );
    }

    const uniqueTokens = new Set();

    for (const symbol of donations.supportedTokens) {
        if (
            !isNonEmptyString(symbol) ||
            !Object.prototype.hasOwnProperty.call(
                config.tokens,
                symbol
            ) ||
            uniqueTokens.has(symbol)
        ) {
            throw new Error(
                `Unsupported or duplicate donation token: ${symbol}.`
            );
        }

        uniqueTokens.add(symbol);
    }
}

/**
 * Validate Reown AppKit configuration.
 *
 * @param {Object} config
 */
function validateAppKit(config) {
    const appKit = config.appKit;

    if (
        !isPlainObject(appKit) ||
        typeof appKit.projectId !== "string" ||
        !/^[a-fA-F0-9]{32}$/.test(appKit.projectId) ||
        appKit.network !== config.network.rpcNetwork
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

    if (
        metadata.url.replace(/\/+$/, "") !==
        config.app.websiteUrl.replace(/\/+$/, "")
    ) {
        throw new Error(
            "AppKit metadata URL does not match website URL."
        );
    }
}

/**
 * Validate social links.
 *
 * An empty social object is allowed.
 *
 * @param {Object} config
 */
function validateSocial(config) {
    if (config.social === undefined) {
        return;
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
}

/**
 * Validate the complete JosJis configuration.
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

    if (!isPlainObject(options)) {
        throw new Error(
            "Invalid configuration validation options."
        );
    }

    const loaderVersion =
        options.loaderVersion || DEFAULT_LOADER_VERSION;

    if (
        !isNonEmptyString(loaderVersion) ||
        typeof loaderVersion !== "string"
    ) {
        throw new Error(
            "Invalid configuration loader version."
        );
    }

    const config = removeDocumentationProperties(rawConfig);
    const version = removeDocumentationProperties(rawVersion);

    validateSchemaValue(
        config,
        CONFIG_SCHEMA,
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
