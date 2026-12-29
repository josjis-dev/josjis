# Development Documentation

This directory contains development standards, coding guidelines, and reusable templates for the josjis project.

All contributors should follow these documents when creating, modifying, or reviewing project files.

## Documentation Structure

| File | Description |
| --- | --- |
| `coding-standards.md` | General coding standards, architecture rules, security practices, and development guidelines. |
| `javascript-template.md` | Standard structure and conventions for JavaScript modules. |
| `html-template.md` | Standard structure and conventions for HTML pages. |
| `css-template.md` | Standard structure and conventions for CSS stylesheets. |

## Development Principles

The josjis project follows these core principles:

1. **Centralized Configuration** — Use the shared configuration and loader published by `josjis-code` at `https://code.josjis.dev/config/`.
2. **Modular Architecture** — Keep modules focused, reusable, and maintainable.
3. **Core Integration** — Use the existing Core architecture for wallet, RPC, token, data, registry, transaction, and error operations.
4. **No Duplicate Infrastructure** — Avoid creating additional AppKit instances, RPC managers, or wallet listeners.
5. **Security First** — Validate inputs, handle errors explicitly, and follow secure Web3 transaction practices.
6. **Backward Compatibility** — Preserve existing public APIs and behavior unless a change is explicitly required.
7. **Consistent Documentation** — Keep file paths, dependencies, responsibilities, and public APIs documented accurately.

## Before Creating or Editing Files

Follow this workflow:

1. Read `coding-standards.md`.
2. Select the appropriate template for the file type.
3. Check existing modules and dependencies before implementing new functionality.
4. Use centralized configuration instead of hardcoding shared values.
5. Reuse existing Core services where applicable.
6. Validate imports, exports, and public APIs.
7. Test the affected functionality before considering the work complete.
8. Update documentation when architecture or public APIs change.

## File Documentation

New source files should include a documentation header containing:

- File path
- Description
- Responsibilities
- Dependencies
- Public API, when applicable

Use English for source code, comments, identifiers, error messages, and user interface strings.

## Architecture Reference

The main project is split across two repositories:

- `josjis-dev/josjis` — The website repository. It contains page markup, website-specific JavaScript, stylesheets, assets, and project documentation.
- `josjis-dev/josjis-code` — The separate shared-code repository. It owns centralized configuration, Core infrastructure, reusable frontend modules, and shared styles.
- `https://code.josjis.dev/` — The published base URL for shared modules and configuration consumed by this website.

Within the website repository:

- `assets/js/` — Website-specific frontend modules.
- `assets/css/` — Website-specific stylesheets.
- `member/` — Legacy member routes retained for backward compatibility.
- `docs/development/` — Development standards and templates.

Refer to the existing source files before assuming that a module, API, or directory exists.

## Maintenance

Keep this documentation synchronized with the actual repository.

When adding a new template:

1. Add the template file to this directory.
2. Update the documentation structure in this README.
3. Ensure the template follows `coding-standards.md`.
4. Verify all example paths and imports against the actual repository structure.

Documentation must describe the current implementation, not an assumed or planned architecture.
