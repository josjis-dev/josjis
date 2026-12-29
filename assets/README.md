# josjis Assets

This directory contains frontend assets used by the josjis website.

## Directory Structure

```text
assets/
├── README.md
├── css/
├── images/
└── js/
    ├── README.md
    ├── components.js
    ├── crypto-donations.js
```

## Directory Responsibilities

| Directory | Responsibility |
|---|---|
| `css/` | Website and page-specific stylesheets. |
| `images/` | References and documentation for centrally hosted project images. |
| `js/` | Website interface components and page-specific scripts. |

## Shared Infrastructure

Central configuration, validation, reusable Web3 Core modules, shared images, and common styles are maintained in the `josjis-code` repository and published through `https://code.josjis.dev`.

- Configuration: `https://code.josjis.dev/config/`
- Core: `https://code.josjis.dev/core/`
- Shared components: `https://code.josjis.dev/components/` (including the website shell)
- Shared styles: `https://code.josjis.dev/css/`
- Shared images: `https://code.josjis.dev/assets/images/`

This repository must not contain duplicate configuration files, Core implementations, or shared header/footer adapters.

## Production Domain

The primary website is:

https://josjis.dev/

Use valid relative paths or the correct production URLs when loading shared assets.

## Development Guidelines

1. Keep files in their appropriate directories.
2. Use descriptive lowercase filenames for new assets.
3. Reuse shared stylesheets and JavaScript modules.
4. Avoid duplicating functionality already provided by josjis-code.
5. Keep page-specific logic in this repository.
6. Load shared public settings through the shared configuration loader.
7. Keep JavaScript compatible with the existing ES module architecture.
8. Preserve existing public URLs unless an intentional migration is required.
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

## Official Links

- Website: https://josjis.dev/
- Application: https://app.josjis.dev/
- Repository: https://github.com/josjis-dev/josjis
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token

---

josjis — One token. One community. Many possibilities.
