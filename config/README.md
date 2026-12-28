
# josjis Configuration System

## Overview

The `config/` directory contains the centralized configuration system for the josjis ecosystem.

It provides a single source of truth for:

- Application metadata
- Blockchain network settings
- RPC endpoints
- Smart contract addresses
- Token metadata
- External dependencies
- Staking configuration
- Liquidity configuration
- Donation configuration
- Reown AppKit settings
- Social links

Application modules must access shared configuration through `config-loader.js`.

Do not fetch `app-config.json` or `version.json` directly from application modules.

## Directory Structure

```text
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
```

## Architecture

The configuration system follows a centralized architecture.

### 1. Configuration Sources

`app-config.json`

Contains the public application configuration.

`version.json`

Contains configuration version metadata and compatibility information.

### 2. Central Configuration Loader

`config-loader.js` is the only public entry point for application modules.

Responsibilities:

- Load application configuration.
- Load version metadata.
- Initialize configuration automatically.
- Coordinate configuration validation.
- Manage configuration readiness.
- Provide access to active configuration.
- Manage local storage caching.
- Retry failed remote requests.
- Recover from remote loading failures using validated cached configuration.
- Support forced configuration refresh.

### 3. Configuration Validation

`config-validator.js` coordinates the complete validation process.

It validates:

- Configuration structure.
- Schema compatibility.
- Configuration version compatibility.
- Application metadata.
- Network settings.
- RPC endpoints.
- Contract addresses.
- Token metadata.
- External dependencies.
- Staking settings.
- Liquidity settings.
- Donation settings.
- AppKit settings.
- Social links.

### 4. Configuration Schema

`config-schema.js` defines the supported configuration structure, required properties, data types, and constraints.

### 5. Configuration Utilities

`config-utils.js` provides reusable functions for:

- Object handling.
- Deep freezing.
- Version parsing and comparison.
- Address validation.
- URL validation.
- Date validation.
- Nested configuration access.
- Configuration normalization.

### 6. Dedicated Validators

Each validator handles one configuration domain.

| Module | Responsibility |
|---|---|
| schema-validator.js | Schema structure and data validation |
| version-validator.js | Configuration and loader version compatibility |
| app-validator.js | Application metadata |
| network-validator.js | Network and chain consistency |
| rpc-validator.js | RPC endpoint configuration |
| contract-validator.js | Smart contract addresses |
| token-validator.js | Token metadata and address consistency |
| dependency-validator.js | External dependency configuration |
| staking-validator.js | Staking configuration |
| liquidity-validator.js | Liquidity and pool configuration |
| donation-validator.js | Donation configuration |
| appkit-validator.js | Reown AppKit configuration |
| social-validator.js | Social links |

## Configuration Flow

```text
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
       +--> config-schema.js
       |
       +--> config-utils.js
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
```

## Public API

Application modules should import configuration directly from `https://code.josjis.dev/config/config-loader.js`.

### Import

```javascript
import {
    configReady,
    loadConfig,
    getConfig,
    getConfigVersion,
    getLoaderVersion,
    getConfigValue,
    clearConfigMemory,
    clearConfigCache
} from "https://code.josjis.dev/config/config-loader.js";
```

Adjust the relative import path according to the location of the importing file.

### Wait for Configuration

```javascript
await configReady;
```

### Get Complete Configuration

```javascript
const config = getConfig();
```

### Get a Nested Configuration Value

```javascript
const chainId = getConfigValue(
    "network.chainId"
);
```

### Get Configuration Version

```javascript
const version = getConfigVersion();
```

### Get Loader Version

```javascript
const loaderVersion = getLoaderVersion();
```

### Force Refresh

```javascript
await loadConfig({
    forceRefresh: true
});
```

### Clear In-Memory Configuration

```javascript
clearConfigMemory();
```

### Clear Local Configuration Cache

```javascript
clearConfigCache();
```

## Validation API

Validation modules should be imported directly only by configuration infrastructure or development tools.

```javascript
import {
    validateConfig,
    checkConfig
} from "./config-validator.js";
```

### Validate Configuration

```javascript
validateConfig(
    rawConfig,
    rawVersion,
    {
        loaderVersion: "1.1.0"
    }
);
```

### Check Configuration Without Throwing

```javascript
const result = checkConfig(
    rawConfig,
    rawVersion
);

if (!result.valid) {
    console.error(result.error);
}
```

## Caching and Recovery

The configuration loader implements:

- Local storage caching.
- Cache format version checking.
- Maximum cache age of seven days.
- Remote request timeout.
- Two retries after the initial failed request.
- Configuration validation before cache activation.
- Recovery using previously validated configuration when remote loading fails.

Invalid or expired cached configuration is rejected.

A failed force refresh does not silently replace the active configuration with invalid data.

## Application Integration Rules

1. Import shared configuration through `config-loader.js`.
2. Wait for `configReady` before calling `getConfig()`.
3. Do not fetch `app-config.json` directly from application modules.
4. Do not fetch `version.json` directly from application modules.
5. Do not duplicate shared contract addresses.
6. Do not hardcode network IDs or shared RPC settings.
7. Keep ABIs in JavaScript modules, not in application configuration JSON.
8. Do not silently replace missing or invalid contract addresses with fallback values.
9. Keep application UI independent from configuration validation internals.
10. Avoid circular dependencies between configuration modules.
11. Preserve the public API of `config-loader.js`.
12. Use English for source code, comments, identifiers, and error messages.

## Adding a New Configuration Property

When adding a new shared configuration property:

1. Update `app-config.json`.
2. Update `config-schema.js`.
3. Update the relevant validator.
4. Update application modules to read the property through `config-loader.js`.
5. Update this README.
6. Update configuration version metadata when required by the change.
7. Test configuration loading and validation.

## Important

`config-loader.js` is the central configuration entry point for the josjis ecosystem.

Application modules should not implement their own configuration fetching, caching, or validation systems.

All shared public configuration must remain centralized and validated before application use.
```
