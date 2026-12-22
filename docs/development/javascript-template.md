JavaScript File Template

Use this template when creating or restructuring JavaScript modules in the josjis repository.

1. File Header

Every JavaScript module should include a documentation header.

/**
 * ============================================================
 * Project: josjis
 * File: assets/js/core/example-manager.js
 * Description: Manages example-related application operations.
 *
 * Responsibilities:
 * - Handle example business logic.
 * - Validate incoming data.
 * - Coordinate with other modules when necessary.
 *
 * Dependencies:
 * - List actual imported project modules.
 *
 * Public API:
 * - initialize()
 * - getExample()
 *
 * Architecture:
 * - ES Module
 * - Modular design
 * - Core-integrated when applicable
 * ============================================================
 */

Adjust the file path, description, responsibilities, dependencies, and public API to match the actual implementation.

2. Complete JavaScript Template

/**
 * ============================================================
 * Project: josjis
 * File: assets/js/core/example-manager.js
 * Description: Manages example-related application operations.
 *
 * Responsibilities:
 * - Handle example business logic.
 * - Validate incoming data.
 *
 * Dependencies:
 * - Required project modules.
 *
 * Public API:
 * - initialize()
 * - getExample()
 *
 * Architecture:
 * - ES Module
 * - Modular design
 * ============================================================
 */

// ------------------------------------------------------------
// Imports
// ------------------------------------------------------------

// Import only required dependencies.

// ------------------------------------------------------------
// Constants
// ------------------------------------------------------------

const ERROR_MESSAGES = Object.freeze({
  INVALID_INPUT: "Invalid input.",
  NOT_INITIALIZED: "Module is not initialized."
});

// ------------------------------------------------------------
// Private State
// ------------------------------------------------------------

let initialized = false;

// ------------------------------------------------------------
// Private Functions
// ------------------------------------------------------------

function validateInput(value) {
  if (value === null || value === undefined) {
    throw new Error(ERROR_MESSAGES.INVALID_INPUT);
  }

  return value;
}

// ------------------------------------------------------------
// Public Functions
// ------------------------------------------------------------

export async function initialize() {
  if (initialized) {
    return true;
  }

  // Initialize required dependencies here.

  initialized = true;

  return true;
}

export async function getExample(value) {
  if (!initialized) {
    throw new Error(ERROR_MESSAGES.NOT_INITIALIZED);
  }

  const validatedValue = validateInput(value);

  return {
    success: true,
    data: validatedValue
  };
}

// ------------------------------------------------------------
// Module Exports
// ------------------------------------------------------------

export default {
  initialize,
  getExample
};

This is a reference structure, not a requirement to add initialization state or a default export to every module. Use only what the module actually needs.

3. Development Rules

Imports and Dependencies

- Use JavaScript ES Modules.
- Import only dependencies required by the module.
- Use existing Core public APIs whenever applicable.
- Avoid circular dependencies.
- Do not create duplicate wallet, RPC, AppKit, or transaction managers.
- Verify every import path against the actual repository structure.

Configuration

- Use "config/config-loader.js" to access central application configuration.
- Do not duplicate values already defined in "config/app-config.json".
- Do not hardcode contract addresses, RPC endpoints, or network settings when central configuration already provides them.
- Keep ABI definitions in JavaScript modules, not JSON configuration.

Functions

- Use descriptive camelCase function names.
- Keep each function focused on one responsibility.
- Validate external input.
- Use predictable return structures.
- Use "async/await" for asynchronous operations where appropriate.

State Management

- Keep private state inside the module.
- Avoid unnecessary global variables.
- Prevent duplicate asynchronous operations where necessary.
- Handle stale responses and cache invalidation appropriately.

Error Handling

- Use meaningful error messages.
- Preserve useful error context.
- Reuse the existing Core error architecture when applicable.
- Never silently ignore unexpected errors.
- Avoid exposing sensitive information in logs.

Public API

- Export only functions intended for external use.
- Keep internal helper functions private.
- Keep named exports and default exports consistent.
- Do not expose internal implementation details unnecessarily.
- Update dependent modules when changing an existing public API.

Documentation

- Keep the file header accurate.
- Use the actual repository path.
- List only dependencies that are actually used.
- List only functions that are actually exported.
- Do not add release numbers or temporary version labels to source-code comments.

4. Core Integration

Application modules must use the established Core entry point.

Example below assumes the application file is located at "assets/js/my-assets.js".

import {
  AppKit,
  Wallet,
  Token,
  Data,
  Transaction,
  Registry,
  Error
} from "./core/index.js";

For files in other directories, adjust the relative path to the actual location of "assets/js/core/index.js".

Use only the namespaces and APIs required by the module.

Core Integration Rules

- Use the existing Core entry point for application-level integrations.
- Use individual internal modules only when implementing Core itself or when the architecture explicitly requires it.
- Do not create another AppKit instance.
- Do not create independent RPC or wallet infrastructure.
- Do not duplicate transaction handling.
- Follow existing module dependencies and avoid circular imports.

5. Final Checklist

- [ ] File path matches the repository structure.
- [ ] Header documentation is accurate.
- [ ] All source code uses English.
- [ ] Imports are necessary and valid.
- [ ] No unused constants or variables.
- [ ] No duplicate Core infrastructure.
- [ ] Configuration uses the central loader where applicable.
- [ ] Input validation is appropriate.
- [ ] Errors are handled consistently.
- [ ] Public API matches actual exports.
- [ ] Named and default exports are consistent.
- [ ] Existing consumers remain compatible.
- [ ] Relevant tests have been executed.

---

josjis — One token. One community. Many possibilities.
