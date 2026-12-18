
# JosJis Static Assets

This directory contains shared frontend assets used throughout the JosJis website and Web3 ecosystem.

## 1. Directory Structure

```text id="assetstree"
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

## 2. Directory Overview

| Directory | Description |
|---|---|
| `css/` | Shared stylesheets and page-specific styling. |
| `images/` | Project logos, token images, and static graphics. |
| `js/` | Shared frontend components, Web3 infrastructure, and application logic. |

Each directory maintains its own README documentation.

## 3. Asset Guidelines

- Keep files in their appropriate directories.
- Use descriptive, lowercase filenames for new assets.
- Reuse shared stylesheets and JavaScript components where possible.
- Avoid duplicating common functionality across pages.
- Keep page-specific logic in its relevant module.
- Do not include private keys, seed phrases, or confidential credentials in frontend assets.
- Load shared public settings from the central configuration system.
- Avoid unnecessary external dependencies.
- Preserve existing file paths unless an intentional migration is required.

## 4. Project Information

| Property | Value |
|---|---|
| Project | JosJis |
| Token | JJS |
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Website | https://josjis.dev/ |
| Repository | https://github.com/josjis-dev/josjis |

## 5. Architecture

JosJis uses a shared frontend architecture.

| Component | Responsibility |
|---|---|
| Shared CSS | Provides consistent page styling. |
| Shared JavaScript | Provides common interface functionality. |
| JosJis Core | Provides reusable Web3 services. |
| Central Configuration | Manages shared public application settings. |
| Application Modules | Maintain page-specific functionality. |

### Configuration Architecture

Shared public settings are maintained outside the assets directory.

```text id="assetconfig"
config/
├── app-config.json
├── config-loader.js
└── version.json
```

The configuration system manages shared settings such as:

- Network information.
- RPC endpoints.
- Token metadata.
- Contract addresses.
- Liquidity configuration.
- Staking configuration.
- External dependency sources and versions.

Contract ABIs remain in JavaScript modules.

## 6. Production Asset Paths

The primary production domain is:

```text id="assetdomain"
https://josjis.dev/
```

Use paths appropriate to the deployed page location.

For shared resources, use the configured production URLs or correct relative paths.

Do not retain outdated `/josjis/` deployment prefixes when they are not part of the production URL structure.

## 7. Development Guidelines

1. Preserve existing directory and module responsibilities.
2. Avoid hardcoding shared contract addresses.
3. Avoid hardcoding shared network settings.
4. Use centralized configuration for shared public values.
5. Keep JavaScript code compatible with the existing ES module architecture.
6. Ensure asset paths work with the production domain.
7. Reuse existing shared components.
8. Do not introduce unnecessary external dependencies.
9. Keep documentation synchronized with the actual repository structure.
10. Use English for code comments, identifiers, error messages, and UI strings.

## 8. Security Guidelines

- Never store private keys or seed phrases in frontend assets.
- Never expose confidential credentials.
- Validate external data before using it.
- Use trusted external dependencies.
- Verify network and contract information before blockchain interactions.
- Require explicit wallet confirmation for transactions.

## 9. Related Documentation

- [CSS Documentation](css/README.md)
- [Images Documentation](images/README.md)
- [JavaScript Documentation](js/README.md)
- [JosJis Core Documentation](js/core/README.md)
- [Central Configuration](../config/README.md)
- [Web3 Configuration](../web3/README.md)

## 10. Official Links

- Website: https://josjis.dev/
- GitHub: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

JosJis — One token. One community. Many possibilities.
