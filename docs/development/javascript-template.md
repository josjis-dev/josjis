JavaScript File Template

Use this template when creating or restructuring JavaScript modules in the josjis repository.

1. File Header

/**
 * ============================================================
 * Project: josjis
 * File: assets/js/core/example-manager.js
 * Description: Manages example-related application operations.
 *
 * Responsibilities:
 * - Handle example business logic.
 * - Validate incoming data.
 * - Coordinate with other Core modules when necessary.
 *
 * Dependencies:
 * - Central application configuration.
 * - Required Core modules.
 *
 * Public API:
 * - initialize()
 * - getExample()
 *
 * Architecture:
 * - ES Module
 * - Core-integrated
 * - No duplicated configuration
 * ============================================================
 */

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
 * - Coordinate with other Core modules when necessary.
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
 * - Core-integrated
 * ============================================================
 */

// ------------------------------------------------------------
// Imports
// ------------------------------------------------------------

// Import only required dependencies.
// Example:
// import { getConfig } from "../../../config/config-loader.js";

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

3. Development Rules

Imports and Dependencies

- Use JavaScript ES Modules.
- Import only dependencies required by the module.
- Use existing Core public APIs whenever applicable.
- Avoid circular dependencies.
- Do not create duplicate wallet, RPC, AppKit, or transaction managers.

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
- Update dependent modules when changing an existing public API.

Documentation

- Keep the file header accurate.
- Use the actual repository path.
- List only dependencies that are actually used.
- List only functions that are actually exported.
- Do not add release numbers or temporary version labels to source-code comments.

4. Core Integration Example

Application modules should import Core through its established public interface.

import {
  Wallet,
  Token,
  Data,
  Transaction,
  Registry,
  Error
} from "./public/index.js";

Use only the namespaces and APIs required by the module.

Do not create independent infrastructure when an equivalent Core API already exists.

5. Final Checklist

- [ ] File path matches the repository structure.
- [ ] Header documentation is accurate.
- [ ] All code uses English.
- [ ] Imports are necessary and valid.
- [ ] No unused constants or variables.
- [ ] No duplicate Core infrastructure.
- [ ] Configuration uses the central loader where applicable.
- [ ] Input validation is appropriate.
- [ ] Errors are handled consistently.
- [ ] Public API matches actual exports.
- [ ] Existing consumers remain compatible.
- [ ] Relevant tests have been executed.

---

josjis — One token. One community. Many possibilities.
