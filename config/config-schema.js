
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
 * - Define supported data types.
 * - Define nested configuration structures.
 * - Define optional configuration properties.
 * - Provide an immutable configuration schema.
 *
 * ============================================================
 */

import { deepFreeze } from "./config-utils.js";

export const CONFIG_SCHEMA_VERSION = 1;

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

        app: {
            type: "object",
            required: [
                "name",
                "description",
                "environment",
                "tagline",
                "websiteUrl",
                "defaultChainId",
                "defaultTokenSymbol"
            ],
            properties: {
                name: {
                    type: "string",
                    minLength: 1
                },
                description: {
                    type: "string",
                    minLength: 1
                },
                environment: {
                    type: "string",
                    minLength: 1
                },
                tagline: {
                    type: "string",
                    minLength: 1
                },
                websiteUrl: {
                    type: "string",
                    format: "uri"
                },
                defaultChainId: {
                    type: "integer",
                    minimum: 1
                },
                defaultTokenSymbol: {
                    type: "string",
                    minLength: 1
                }
            },
            additionalProperties: true
        },

        network: {
            type: "object",
            required: [
                "name",
                "chainId",
                "chainHex",
                "rpcNetwork",
                "nativeCurrency",
                "explorer"
            ],
            properties: {
                name: {
                    type: "string",
                    minLength: 1
                },
                chainId: {
                    type: "integer",
                    minimum: 1
                },
                chainHex: {
                    type: "string",
                    pattern: "^0x[0-9a-fA-F]+$"
                },
                rpcNetwork: {
                    type: "string",
                    minLength: 1
                },
                nativeCurrency: {
                    type: "object",
                    required: [
                        "name",
                        "symbol",
                        "decimals"
                    ],
                    properties: {
                        name: {
                            type: "string",
                            minLength: 1
                        },
                        symbol: {
                            type: "string",
                            minLength: 1
                        },
                        decimals: {
                            type: "integer",
                            minimum: 0,
                            maximum: 255
                        }
                    },
                    additionalProperties: true
                },
                explorer: {
                    type: "object",
                    required: [
                        "name",
                        "baseUrl",
                        "addressUrl",
                        "tokenUrl",
                        "transactionUrl"
                    ],
                    properties: {
                        name: {
                            type: "string",
                            minLength: 1
                        },
                        baseUrl: {
                            type: "string",
                            format: "uri"
                        },
                        addressUrl: {
                            type: "string",
                            format: "uri"
                        },
                        tokenUrl: {
                            type: "string",
                            format: "uri"
                        },
                        transactionUrl: {
                            type: "string",
                            format: "uri"
                        }
                    },
                    additionalProperties: true
                }
            },
            additionalProperties: true
        },

        rpc: {
            type: "object",
            required: [
                "timeout",
                "endpoints"
            ],
            properties: {
                timeout: {
                    type: "integer",
                    minimum: 1
                },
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
                    items: {
                        type: "object",
                        required: [
                            "name",
                            "url",
                            "enabled"
                        ],
                        properties: {
                            name: {
                                type: "string",
                                minLength: 1
                            },
                            url: {
                                type: "string",
                                format: "uri"
                            },
                            enabled: {
                                type: "boolean"
                            },
                            priority: {
                                type: "integer",
                                minimum: 1
                            }
                        },
                        additionalProperties: true
                    }
                }
            },
            additionalProperties: true
        },

        dependencies: {
            type: "object",
            required: [
                "ethers",
                "reownAppKit",
                "reownEthersAdapter"
            ],
            properties: {
                ethers: {
                    $ref: "#/$defs/dependency"
                },
                reownAppKit: {
                    $ref: "#/$defs/dependency"
                },
                reownEthersAdapter: {
                    $ref: "#/$defs/dependency"
                }
            },
            additionalProperties: true
        },

        contracts: {
            type: "object",
            required: [
                "JJS_TOKEN",
                "JJS_STAKING"
            ],
            properties: {
                JJS_TOKEN: {
                    $ref: "#/$defs/contractAddress"
                },
                JJS_STAKING: {
                    $ref: "#/$defs/contractAddress"
                },
                JJS_LOCKER: {
                    anyOf: [
                        {
                            $ref: "#/$defs/contractAddress"
                        },
                        {
                            type: "null"
                        }
                    ]
                },
                JJS_LIQUIDITY: {
                    anyOf: [
                        {
                            $ref: "#/$defs/contractAddress"
                        },
                        {
                            type: "null"
                        }
                    ]
                }
            },
            additionalProperties: true
        },

        tokens: {
            type: "object",
            required: [
                "JJS",
                "USDT0",
                "POL"
            ],
            properties: {
                JJS: {
                    $ref: "#/$defs/token"
                },
                USDT0: {
                    $ref: "#/$defs/token"
                },
                POL: {
                    $ref: "#/$defs/token"
                }
            },
            additionalProperties: true
        },

        staking: {
            type: "object",
            required: [
                "contractAddress",
                "deploymentBlock",
                "autoRefresh",
                "logChunkSize",
                "positionBatchSize",
                "cacheDuration",
                "transaction"
            ],
            properties: {
                contractAddress: {
                    $ref: "#/$defs/contractAddress"
                },
                deploymentBlock: {
                    type: "integer",
                    minimum: 1
                },
                autoRefresh: {
                    type: "integer",
                    minimum: 1
                },
                logChunkSize: {
                    type: "integer",
                    minimum: 1
                },
                eventScanOverlap: {
                    type: "integer",
                    minimum: 1
                },
                eventScanConcurrency: {
                    type: "integer",
                    minimum: 1
                },
                positionBatchSize: {
                    type: "integer",
                    minimum: 1
                },
                cacheDuration: {
                    type: "integer",
                    minimum: 1
                },
                transaction: {
                    type: "object",
                    required: [
                        "confirmations",
                        "timeout"
                    ],
                    properties: {
                        confirmations: {
                            type: "integer",
                            minimum: 1
                        },
                        timeout: {
                            type: "integer",
                            minimum: 1
                        }
                    },
                    additionalProperties: true
                }
            },
            additionalProperties: true
        },

        liquidity: {
            type: "object",
            required: [
                "chainId",
                "poolManager",
                "reservesLens",
                "expectedPoolId",
                "refreshInterval",
                "poolKey"
            ],
            properties: {
                chainId: {
                    type: "integer",
                    minimum: 1
                },
                poolManager: {
                    $ref: "#/$defs/contractAddress"
                },
                reservesLens: {
                    $ref: "#/$defs/contractAddress"
                },
                expectedPoolId: {
                    type: "string",
                    pattern: "^0x[a-fA-F0-9]{64}$"
                },
                refreshInterval: {
                    type: "integer",
                    minimum: 1
                },
                poolKey: {
                    type: "object",
                    required: [
                        "currency0",
                        "currency1",
                        "fee",
                        "tickSpacing",
                        "hooks"
                    ],
                    properties: {
                        currency0: {
                            $ref: "#/$defs/contractAddress"
                        },
                        currency1: {
                            $ref: "#/$defs/contractAddress"
                        },
                        fee: {
                            type: "integer",
                            minimum: 0
                        },
                        tickSpacing: {
                            type: "integer",
                            minimum: 1
                        },
                        hooks: {
                            $ref: "#/$defs/anyAddress"
                        }
                    },
                    additionalProperties: true
                }
            },
            additionalProperties: true
        },

        donations: {
            type: "object",
            required: [
                "walletAddress",
                "supportedTokens"
            ],
            properties: {
                walletAddress: {
                    $ref: "#/$defs/contractAddress"
                },
                supportedTokens: {
                    type: "array",
                    minItems: 1,
                    uniqueItems: true,
                    items: {
                        type: "string",
                        minLength: 1
                    }
                }
            },
            additionalProperties: true
        },

        appKit: {
            type: "object",
            required: [
                "projectId",
                "network",
                "enableReconnect",
                "enableAnalytics",
                "metadata"
            ],
            properties: {
                projectId: {
                    type: "string",
                    minLength: 1
                },
                network: {
                    type: "string",
                    minLength: 1
                },
                enableReconnect: {
                    type: "boolean"
                },
                enableAnalytics: {
                    type: "boolean"
                },
                metadata: {
                    type: "object",
                    required: [
                        "name",
                        "description",
                        "url",
                        "icons"
                    ],
                    properties: {
                        name: {
                            type: "string",
                            minLength: 1
                        },
                        description: {
                            type: "string",
                            minLength: 1
                        },
                        url: {
                            type: "string",
                            format: "uri"
                        },
                        icons: {
                            type: "array",
                            minItems: 1,
                            items: {
                                type: "string",
                                format: "uri"
                            }
                        }
                    },
                    additionalProperties: true
                }
            },
            additionalProperties: true
        },

        social: {
            type: "object",
            properties: {
                x: {
                    type: "string",
                    format: "uri"
                },
                telegram: {
                    type: "string",
                    format: "uri"
                },
                tiktok: {
                    type: "string",
                    format: "uri"
                }
            },
            additionalProperties: true
        }
    },

    $defs: {
        dependency: {
            type: "object",
            required: [
                "name",
                "version",
                "source"
            ],
            properties: {
                name: {
                    type: "string",
                    minLength: 1
                },
                version: {
                    type: "string",
                    pattern: "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$"
                },
                source: {
                    type: "string",
                    format: "uri"
                }
            },
            additionalProperties: true
        },

        contractAddress: {
            type: "string",
            pattern: "^0x[a-fA-F0-9]{40}$"
        },

        anyAddress: {
            type: "string",
            pattern: "^0x[a-fA-F0-9]{40}$"
        },

        token: {
            type: "object",
            required: [
                "name",
                "symbol",
                "address",
                "decimals",
                "standard"
            ],
            properties: {
                name: {
                    type: "string",
                    minLength: 1
                },
                symbol: {
                    type: "string",
                    minLength: 1
                },
                address: {
                    anyOf: [
                        {
                            $ref: "#/$defs/contractAddress"
                        },
                        {
                            type: "null"
                        }
                    ]
                },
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
            },
            additionalProperties: true
        }
    },

    additionalProperties: true
});

export default CONFIG_SCHEMA;
