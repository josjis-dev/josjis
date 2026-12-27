
# josjis Assets

This directory contains shared frontend assets used by the josjis website and Web3 applications.

## Directory Structure

```text
assets/
├── README.md
├── css/
│   ├── README.md
│   ├── my-assets.css
│   ├── shared-layout.css
│   └── style.css
├── images/
│   ├── README.md
│   ├── josjis-logo-circle.png
│   ├── josjis-logo.jpg
│   ├── pol-logo.png
│   └── usdt0-logo.png
└── js/
    ├── README.md
    ├── components.js
    ├── core/
    ├── diagnostic/
    ├── footer.js
    ├── header.js
    └── my-assets.js
```

## Directory Responsibilities

| Directory | Responsibility |
|---|---|
| `css/` | Shared and page-specific stylesheets. |
| `images/` | Project logos, token images, and static graphics. |
| `js/` | Shared interface components, Web3 Core, and application scripts. |

## Architecture

The assets directory is part of the frontend layer.

```text
Central Configuration
        |
        v
Configuration Loader
        |
        v
josjis Core
        |
        v
Frontend Components and Application Pages
        |
        v
Polygon Mainnet
```

The diagram describes the logical application flow. Individual pages should import only the modules they need.

### Shared Configuration

Public application settings are maintained in:

```text
config/
├── app-config.json
├── version.json
├── config-loader.js
├── config-schema.js
├── config-validator.js
├── config-utils.js
└── validators/
```

Shared settings include network information, RPC endpoints, token metadata, contract addresses, staking configuration, liquidity configuration, and external dependency sources.

Contract ABIs remain in JavaScript modules.

### josjis Core

The shared Web3 implementation is maintained in the `josjis-code` repository and published through `https://code.josjis.dev`.

This repository retains lightweight compatibility entry points:

```text
assets/js/core/
├── README.md
├── index.js
└── public/
    ├── appkit.js
    ├── data.js
    ├── error.js
    ├── registry.js
    ├── rpc.js
    ├── token.js
    ├── transaction.js
    └── wallet.js
```

These local modules forward imports to the shared Core public API. Core managers and their internal dependencies are not duplicated in this repository.

See [josjis Core Documentation](js/core/README.md) for the local compatibility API and [josjis-code](https://github.com/josjis-dev/josjis-code) for the shared implementation.

## Production Domain

The primary website is:

https://josjis.dev/

Use valid relative paths or the correct production URLs when loading shared assets.

Do not retain outdated `/josjis/` deployment prefixes unless a specific deployment path requires them.

## Development Guidelines

1. Keep files in their appropriate directories.
2. Use descriptive lowercase filenames for new assets.
3. Reuse shared stylesheets and JavaScript modules.
4. Avoid duplicating functionality already provided by Core.
5. Keep page-specific logic in its relevant application directory.
6. Load shared public settings through the central configuration loader.
7. Keep JavaScript compatible with the existing ES module architecture.
8. Preserve existing public APIs and file paths unless an intentional migration is required.
9. Do not introduce unnecessary external dependencies.
10. Keep documentation synchronized with the actual repository.

## Security Guidelines

- Never store private keys or seed phrases in frontend assets.
- Never expose confidential credentials.
- Validate external data before using it.
- Validate network and contract information before blockchain interactions.
- Require explicit wallet confirmation for transactions.

## Related Documentation

- [CSS Assets](css/README.md)
- [Image Assets](images/README.md)
- [JavaScript Assets](js/README.md)
- [josjis Core](js/core/README.md)
- [Central Configuration](../config/README.md)

## Official Links

- Website: https://josjis.dev/
- Repository: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

josjis — One token. One community. Many possibilities.
