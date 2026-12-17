
# JosJis Configuration System

Centralized configuration system for the JosJis Web3 ecosystem.

This directory contains the configuration files, schema definitions, validation logic, utility functions, and configuration loader used by JosJis applications.

## 1. Directory Structure

```text
config/
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
├── config-utils.js
└── README.md
```

## 2. File Responsibilities

| File | Responsibility |
|---|---|
| `app-config.json` | Stores centralized application configuration. |
| `version.json` | Stores configuration version and compatibility metadata. |
| `config-loader.js` | Loads, validates, caches, and exposes configuration. |
| `config-schema.js` | Defines the configuration structure and data types. |
| `config-validator.js` | Validates configuration structure and business rules. |
| `config-utils.js` | Provides reusable configuration utility functions. |
| `README.md` | Documents the configuration system. |

## 3. Architecture

All application modules must access centralized configuration through `config-loader.js`.

```text
Application Modules
        |
        v
  config-loader.js
        |
        +----------------------+
        |                      |
        v                      v
 app-config.json         version.json
        |
        v
 config-validator.js
        |
        +----------------------+
        |                      |
        v                      v
 config-schema.js       config-utils.js
        |
        v
 Validated Configuration
        |
        v
 Immutable Configuration
        |
        v
 Application Modules
```

### Core Principles

- `config-loader.js` is the only public entry point.
- Configuration data must not be duplicated across application modules.
- Validation must happen before configuration activation.
- Invalid remote configuration must never replace valid active configuration.
- Contract addresses must never be silently replaced with fallback addresses.
- Configuration objects are immutable after activation.
- Configuration version compatibility must be checked before activation.

## 4. Configuration Files

### app-config.json

Contains the public configuration used by JosJis applications.

Main configuration sections include:

- Application information
- Blockchain network
- RPC endpoints
- External dependencies
- Smart contract addresses
- Token metadata
- Staking settings
- Liquidity settings
- Donation settings
- Reown AppKit settings
- Social links

Example:

```json
{
  "schemaVersion": 1,
  "configVersion": "1.0.2",
  "updatedAt": "2026-12-15"
}
```

The example above only illustrates version metadata. It is not a complete application configuration.

### version.json

Contains configuration compatibility metadata.

Example:

```json
{
  "schemaVersion": 1,
  "configVersion": "1.0.2",
  "minimumLoaderVersion": "1.0.0",
  "updatedAt": "2026-12-15"
}
```

The `configVersion` and `updatedAt` values must match those in `app-config.json`.

## 5. Configuration Loader

The loader is responsible for:

1. Fetching `app-config.json`.
2. Fetching `version.json`.
3. Validating the configuration.
4. Checking loader compatibility.
5. Activating valid configuration.
6. Saving validated configuration to local storage.
7. Recovering from temporary network failures.
8. Providing a consistent public API.

### Importing the Loader

Application modules should import configuration from the loader.

```javascript
import {
    loadConfig,
    getConfig,
    getConfigValue,
    configReady
} from "/config/config-loader.js";
```

For nested application directories, use the appropriate relative path or absolute site URL.

### Loading Configuration

```javascript
await configReady;

const config = getConfig();

console.log(config.app.name);
console.log(config.network.chainId);
```

### Reading Configuration Values

```javascript
const websiteUrl = getConfigValue("app.websiteUrl");

const tokenAddress = getConfigValue(
    "contracts.JJS_TOKEN"
);

const stakingAddress = getConfigValue(
    "contracts.JJS_STAKING"
);
```

### Using a Fallback Value

```javascript
const value = getConfigValue(
    "app.optionalSetting",
    null
);
```

Fallback values are for optional configuration lookups. They must not be used to silently replace missing contract addresses or critical network settings.

### Refreshing Configuration

```javascript
await loadConfig({
    forceRefresh: true
});
```

A failed refresh must not replace an already active valid configuration.

## 6. Configuration Validation

`config-validator.js` validates the configuration before activation.

It provides the following public exports:

| Export | Description |
|---|---|
| `validateConfig()` | Validates the complete configuration and throws on failure. |
| `checkConfig()` | Returns a validation result without throwing. |
| `CONFIG_SCHEMA` | Exposes the configuration schema. |
| `CONFIG_SCHEMA_VERSION` | Exposes the supported schema version. |

Example:

```javascript
import {
    validateConfig,
    checkConfig
} from "./config-validator.js";

const result = checkConfig(config, version);

if (!result.valid) {
    console.error(result.error);
}
```

Validation covers:

- Schema structure and required properties
- Configuration version compatibility
- Application information
- Blockchain network consistency
- RPC endpoint configuration
- Smart contract addresses
- Token metadata
- External dependency versions
- Staking configuration
- Liquidity configuration
- Donation configuration
- AppKit configuration
- Social links

## 7. Configuration Utilities

`config-utils.js` provides reusable helper functions.

| Function | Description |
|---|---|
| `removeDocumentationProperties()` | Removes documentation-only properties. |
| `deepFreeze()` | Recursively makes objects immutable. |
| `parseVersion()` | Parses semantic versions. |
| `compareVersions()` | Compares semantic versions. |
| `isValidAddress()` | Validates blockchain addresses. |
| `isValidUrl()` | Validates URLs. |
| `isPositiveInteger()` | Checks positive integers. |
| `isNonNegativeInteger()` | Checks non-negative integers. |
| `isIntegerInRange()` | Checks integer ranges. |
| `isNonEmptyString()` | Checks required text values. |
| `isValidDate()` | Validates calendar dates. |
| `isPlainObject()` | Checks plain JavaScript objects. |
| `wait()` | Provides an asynchronous delay. |
| `getNestedValue()` | Reads nested object properties. |
| `normalizeAddress()` | Normalizes an address for comparison. |
| `addressesEqual()` | Compares blockchain addresses. |

## 8. Caching and Recovery

The loader uses browser local storage to retain the latest validated configuration.

Current cache settings:

| Setting | Value |
|---|---|
| Cache key | `josjis_central_config_v1` |
| Cache format | `1` |
| Maximum cache age | 7 days |
| Fetch timeout | 10 seconds |
| Retry attempts | 2 |
| Retry delay | 1 second |

The recovery process:

1. Attempt to fetch remote configuration.
2. Retry failed requests.
3. Keep the currently active configuration if a refresh fails.
4. Use a previously validated local cache if no active configuration exists.
5. Reject expired or invalid cache entries.
6. Report initialization failure if no valid configuration is available.

Cached configuration must pass validation again before activation.

## 9. Version Management

The configuration system uses semantic versioning:

```text
MAJOR.MINOR.PATCH
```

Examples:

- `1.0.0`
- `1.0.1`
- `1.1.0`
- `2.0.0`

Version responsibilities:

| Property | Purpose |
|---|---|
| `schemaVersion` | Identifies the configuration structure version. |
| `configVersion` | Identifies the configuration release. |
| `minimumLoaderVersion` | Defines the minimum compatible loader version. |
| `updatedAt` | Records the configuration update date. |

Changes to the configuration structure may require a schema version update and corresponding validator changes.

## 10. Security and Reliability Rules

Follow these rules when modifying the configuration system:

1. Never expose private keys, seed phrases, or secret credentials.
2. Never silently substitute contract addresses.
3. Never activate an invalid configuration.
4. Never bypass chain ID validation.
5. Never modify active configuration objects directly.
6. Validate external URLs before using them.
7. Keep configuration metadata consistent across both JSON files.
8. Preserve valid cached configuration during temporary network failures.
9. Do not store sensitive information in browser local storage.
10. Review changes to contract addresses before publishing.

All public configuration values must be treated as publicly accessible.

## 11. Development Guidelines

When adding a new configuration property:

1. Add the property to `app-config.json`.
2. Define its structure in `config-schema.js`.
3. Add business validation in `config-validator.js` when necessary.
4. Update consuming application modules.
5. Update this documentation.
6. Test configuration loading and validation.
7. Publish the configuration files together when their versions must remain synchronized.

Do not place contract ABIs in `app-config.json`. Keep ABIs in dedicated JavaScript modules.

Do not duplicate configuration values in application modules when they can be obtained through the central loader.

## 12. Public Entry Point

The official public configuration entry point is:

```text
https://josjis.dev/config/config-loader.js
```

Applications across the JosJis ecosystem should use this loader rather than implementing separate configuration systems.

---

**JosJis**

One token. One community. Many possibilities.
