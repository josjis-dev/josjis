JosJis Configuration System

Overview

The "config/" directory contains the centralized configuration system for the JosJis ecosystem.

It provides a single source of truth for application settings, network configuration, RPC endpoints, smart contract addresses, token metadata, dependencies, and application modules.

All application modules should use the centralized configuration instead of duplicating shared values.

Directory Structure

config/
├── README.md
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
├── config-utils.js
└── validators/
    ├── schema-validator.js
    ├── version-validator.js
    ├── app-validator.js
    ├── network-validator.js
    ├── rpc-validator.js
    ├── contract-validator.js
    ├── token-validator.js
    ├── dependency-validator.js
    ├── staking-validator.js
    ├── liquidity-validator.js
    ├── donation-validator.js
    ├── appkit-validator.js
    └── social-validator.js

Core Files

app-config.json

The primary configuration source.

Contains:

- Application information
- Network settings
- RPC endpoints
- Smart contract addresses
- Token metadata
- External dependencies
- Staking settings
- Liquidity settings
- Donation settings
- AppKit settings
- Social links

version.json

Contains configuration version metadata.

config-loader.js

Responsible for:

- Loading the application configuration
- Loading version metadata
- Managing configuration readiness
- Providing access through "getConfig()"
- Managing configuration cache
- Invoking configuration validation

config-schema.js

Defines the supported configuration structure, required properties, data types, and constraints.

config-validator.js

Acts as the public validation entry point.

Responsible for:

- Coordinating validation modules
- Running the complete validation process
- Exporting "validateConfig()"
- Exporting "checkConfig()"
- Exporting schema metadata

config-utils.js

Provides shared utility functions for configuration processing, including version handling, address validation, URL validation, and object utilities.

Validators

Each validator handles one specific configuration domain.

Module| Responsibility
schema-validator.js| Schema definitions, references, and data validation
version-validator.js| Configuration and loader version compatibility
app-validator.js| Application metadata
network-validator.js| Network and chain consistency
rpc-validator.js| RPC endpoint configuration
contract-validator.js| Smart contract addresses
token-validator.js| Token metadata and address consistency
dependency-validator.js| External dependency versions and sources
staking-validator.js| Staking configuration
liquidity-validator.js| Liquidity and pool configuration
donation-validator.js| Donation configuration
appkit-validator.js| Reown AppKit configuration
social-validator.js| Social links

Configuration Flow

app-config.json
       |
       v
version.json
       |
       v
config-loader.js
       |
       v
config-validator.js
       |
       +--> schema-validator.js
       +--> version-validator.js
       +--> app-validator.js
       +--> network-validator.js
       +--> rpc-validator.js
       +--> contract-validator.js
       +--> token-validator.js
       +--> dependency-validator.js
       +--> staking-validator.js
       +--> liquidity-validator.js
       +--> donation-validator.js
       +--> appkit-validator.js
       +--> social-validator.js
       |
       v
Validated Configuration
       |
       v
Application Modules

Public API

The public validation API must remain compatible with existing consumers.

import {
    validateConfig,
    checkConfig
} from "./config-validator.js";

Validate configuration:

validateConfig(
    rawConfig,
    rawVersion,
    {
        loaderVersion: "1.1.0"
    }
);

Check configuration without throwing:

const result = checkConfig(
    rawConfig,
    rawVersion
);

if (!result.valid) {
    console.error(result.error);
}

Development Rules

1. Keep shared configuration values in "app-config.json".
2. Do not duplicate network IDs, contract addresses, token addresses, or application settings in application modules.
3. Keep configuration schema definitions in "config-schema.js".
4. Keep reusable configuration utilities in "config-utils.js".
5. Keep each validator focused on one responsibility.
6. Keep validator modules independent of application UI modules.
7. Avoid circular imports between configuration modules.
8. Do not silently replace missing or invalid contract addresses with fallback values.
9. Preserve the public API of "config-validator.js".
10. Use English for source code, comments, identifiers, and error messages.

Adding a New Validator

When adding a new configuration section:

1. Define its structure in "config-schema.js".
2. Create a dedicated validator inside "validators/".
3. Export the validator function.
4. Import it into "config-validator.js".
5. Register it in the complete validation sequence.
6. Update this README.

Important

The directory structure above describes the intended modular architecture.

A validator module must not be imported until its implementation exists. Update this documentation as the actual repository structure changes.

The centralized configuration remains the source of truth for shared application settings.
