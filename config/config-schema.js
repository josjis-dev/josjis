
/**
 * ============================================================
 * PROJECT: JOSJIS
 * MODULE: CONFIGURATION SCHEMA
 * FILE: config/config-schema.js
 * ============================================================
 *
 * PURPOSE:
 * Defines the supported structure of the centralized
 * JosJis application configuration.
 *
 * RESPONSIBILITIES:
 * - Define required configuration sections.
 * - Define supported data types and constraints.
 * - Define nested configuration structures.
 * - Reject unknown configuration properties.
 * - Provide an immutable configuration schema.
 *
 * ============================================================
 */

import { deepFreeze } from "./config-utils.js";

export const CONFIG_SCHEMA_VERSION = 1;

/**
 * Create a strict object schema.
 *
 * Unknown properties are rejected.
 * Documentation properties must be removed before validation.
 *
 * @param {string[]} required
 * @param {Object} properties
 * @returns {Object}
 */
function objectSchema(required, properties) {
    return {
        type: "object",
        required,
        properties,
        additionalProperties: false
    };
}

/**
 * Create a non-empty string schema.
 *
 * @param {Object} options
 * @returns {Object}
 */
function stringSchema(options = {}) {
    return {
        type: "string",
        minLength: 1,
        ...options
    };
}

/**
 * Create a positive integer schema.
 *
 * @param {Object} options
 * @returns {Object}
 */
function positiveIntegerSchema(options = {}) {
    return {
        type: "integer",
        minimum: 1,
        ...options
    };
}

/**
 * Create a contract address schema.
 *
 * @returns {Object}
 */
function contractAddressSchema() {
    return {
        $ref: "#/$defs/contractAddress"
    };
}

/**
 * Create a nullable contract address schema.
 *
 * @returns {Object}
 */
function nullableContractAddressSchema() {
    return {
        anyOf: [
            contractAddressSchema(),
            { type: "null" }
        ]
    };
}

/**
 * Create a URL schema.
 *
 * @returns {Object}
 */
function urlSchema() {
    return {
        type: "string",
        format: "uri",
        minLength: 1
    };
}

export const CONFIG_SCHEMA = deepFreeze({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://josjis.dev/config/config-schema.json",
    title: "JosJis Application Configuration",
    description: "Schema for the centralized JosJis Web3 ecosystem configuration.",
    type: "object",

    required: [
        "schemaVersion",
        "configVersion",
        "updatedAt",
        "app",
        "network",
        "rpc",
        "dependencies",
        "appKit",
        "contracts",
        "tokens"
    ],

    properties: {
        schemaVersion: {
            type: "integer",
            const: CONFIG_SCHEMA_VERSION
        },

        configVersion: {
            type: "string",
            pattern: "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$"
        },

        updatedAt: {
            type: "string",
            format: "date"
        },

        app: objectSchema(
            [
                "name",
                "description",
                "environment",
                "tagline",
                "websiteUrl",
                "defaultChainId",
                "defaultTokenSymbol"
            ],
            {
                name: stringSchema(),
                description: stringSchema(),
                environment: stringSchema(),
                tagline: stringSchema(),
                websiteUrl: urlSchema(),
                defaultChainId: positiveIntegerSchema(),
                defaultTokenSymbol: stringSchema()
            }
        ),

        network: objectSchema(
            [
                "name",
                "chainId",
                "chainHex",
                "rpcNetwork",
                "nativeCurrency",
                "explorer"
            ],
            {
                name: stringSchema(),

                chainId: positiveIntegerSchema(),

                chainHex: {
                    type: "string",
                    pattern: "^0x[0-9a-fA-F]+$"
                },

                rpcNetwork: stringSchema(),

                nativeCurrency: objectSchema(
                    [
                        "name",
                        "symbol",
                        "decimals"
                    ],
                    {
                        name: stringSchema(),
                        symbol: stringSchema(),
                        decimals: {
                            type: "integer",
                            minimum: 0,
                            maximum: 255
                        }
                    }
                ),

                explorer: objectSchema(
                    [
                        "name",
                        "baseUrl",
                        "addressUrl",
                        "tokenUrl",
                        "transactionUrl"
                    ],
                    {
                        name: stringSchema(),
                        baseUrl: urlSchema(),
                        addressUrl: urlSchema(),
                        tokenUrl: urlSchema(),
                        transactionUrl: urlSchema()
                    }
                )
            }
        ),

        rpc: objectSchema(
            [
                "timeout",
                "endpoints"
            ],
            {
                timeout: positiveIntegerSchema(),

                retryAttempts: {
                    type: "integer",
                    minimum: 0
                },

                retryDelay: {
                    type: "integer",
                    minimum: 0
                },

                healthCheckInterval: {
                    type: "integer",
                    minimum: 0
                },

                failureThreshold: {
                    type: "integer",
                    minimum: 0
                },

                cooldownPeriod: {
                    type: "integer",
                    minimum: 0
                },

                endpoints: {
                    type: "array",
                    minItems: 1,
                    items: objectSchema(
                        [
                            "name",
                            "url",
                            "enabled"
                        ],
                        {
                            name: stringSchema(),
                            url: urlSchema(),
                            enabled: {
                                type: "boolean"
                            },
                            priority: positiveIntegerSchema()
                        }
                    )
                }
            }
        ),

        dependencies: objectSchema(
            [
                "ethers",
                "reownAppKit",
                "reownEthersAdapter"
            ],
            {
                ethers: {
                    $ref: "#/$defs/dependency"
                },

                reownAppKit: {
                    $ref: "#/$defs/dependency"
                },

                reownEthersAdapter: {
                    $ref: "#/$defs/dependency"
                }
            }
        ),

        contracts: objectSchema(
            [
                "JJS_TOKEN",
                "JJS_STAKING"
            ],
            {
                JJS_TOKEN: contractAddressSchema(),
                JJS_STAKING: contractAddressSchema(),
                JJS_LOCKER: nullableContractAddressSchema(),
                JJS_LIQUIDITY: nullableContractAddressSchema()
            }
        ),

        tokens: objectSchema(
            [
                "JJS",
                "USDT0",
                "POL"
            ],
            {
                JJS: {
                    $ref: "#/$defs/token"
                },

                USDT0: {
                    $ref: "#/$defs/token"
                },

                POL: {
                    $ref: "#/$defs/token"
                }
            }
        ),

        staking: objectSchema(
            [
                "contractAddress",
                "deploymentBlock",
                "autoRefresh",
                "logChunkSize",
                "positionBatchSize",
                "cacheDuration",
                "transaction"
            ],
            {
                contractAddress: contractAddressSchema(),

                deploymentBlock: positiveIntegerSchema(),
                autoRefresh: positiveIntegerSchema(),
                logChunkSize: positiveIntegerSchema(),

                eventScanOverlap: positiveIntegerSchema(),
                eventScanConcurrency: positiveIntegerSchema(),

                positionBatchSize: positiveIntegerSchema(),
                cacheDuration: positiveIntegerSchema(),

                transaction: objectSchema(
                    [
                        "confirmations",
                        "timeout"
                    ],
                    {
                        confirmations: positiveIntegerSchema(),
                        timeout: positiveIntegerSchema()
                    }
                )
            }
        ),

        liquidity: objectSchema(
            [
                "chainId",
                "poolManager",
                "reservesLens",
                "expectedPoolId",
                "refreshInterval",
                "poolKey"
            ],
            {
                chainId: positiveIntegerSchema(),

                poolManager: contractAddressSchema(),
                reservesLens: contractAddressSchema(),

                expectedPoolId: {
                    type: "string",
                    pattern: "^0x[a-fA-F0-9]{64}$"
                },

                refreshInterval: positiveIntegerSchema(),

                poolKey: objectSchema(
                    [
                        "currency0",
                        "currency1",
                        "fee",
                        "tickSpacing",
                        "hooks"
                    ],
                    {
                        currency0: contractAddressSchema(),
                        currency1: contractAddressSchema(),

                        fee: {
                            type: "integer",
                            minimum: 0,
                            maximum: 1000000
                        },

                        tickSpacing: positiveIntegerSchema(),

                        hooks: {
                            $ref: "#/$defs/anyAddress"
                        }
                    }
                )
            }
        ),

        donations: objectSchema(
            [
                "walletAddress",
                "supportedTokens"
            ],
            {
                walletAddress: contractAddressSchema(),

                supportedTokens: {
                    type: "array",
                    minItems: 1,
                    uniqueItems: true,
                    items: stringSchema()
                }
            }
        ),

        appKit: objectSchema(
            [
                "projectId",
                "network",
                "enableReconnect",
                "enableAnalytics",
                "metadata"
            ],
            {
                projectId: {
                    type: "string",
                    pattern: "^[a-fA-F0-9]{32}$"
                },

                network: stringSchema(),

                enableReconnect: {
                    type: "boolean"
                },

                enableAnalytics: {
                    type: "boolean"
                },

                metadata: objectSchema(
                    [
                        "name",
                        "description",
                        "url",
                        "icons"
                    ],
                    {
                        name: stringSchema(),
                        description: stringSchema(),
                        url: urlSchema(),

                        icons: {
                            type: "array",
                            minItems: 1,
                            items: urlSchema()
                        }
                    }
                )
            }
        ),

        social: objectSchema(
            [],
            {
                x: urlSchema(),
                telegram: urlSchema(),
                tiktok: urlSchema()
            }
        )
    },

    $defs: {
        dependency: objectSchema(
            [
                "name",
                "version",
                "source"
            ],
            {
                name: stringSchema(),

                version: {
                    type: "string",
                    pattern: "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$"
                },

                source: urlSchema()
            }
        ),

        contractAddress: {
            type: "string",
            pattern: "^0x[a-fA-F0-9]{40}$"
        },

        anyAddress: {
            type: "string",
            pattern: "^0x[a-fA-F0-9]{40}$"
        },

        token: objectSchema(
            [
                "name",
                "symbol",
                "address",
                "decimals",
                "standard"
            ],
            {
                name: stringSchema(),
                symbol: stringSchema(),

                address: nullableContractAddressSchema(),

                decimals: {
                    type: "integer",
                    minimum: 0,
                    maximum: 255
                },

                standard: {
                    enum: [
                        "ERC20",
                        "NATIVE"
                    ]
                }
            }
        )
    },

    additionalProperties: false
});

export default CONFIG_SCHEMA;
