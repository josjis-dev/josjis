# josjis Core Integration

## Overview

The main josjis website consumes the shared Web3 infrastructure maintained in `josjis-code`.

The local Core directory is a compatibility layer only. It keeps stable import paths for existing website pages while forwarding every public namespace to the shared implementation hosted at `code.josjis.dev`.

## Local Structure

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

## Import API

Use the aggregate entry point when an application needs multiple namespaces:

```javascript
import {
    AppKit,
    RPC,
    Registry,
    Wallet,
    Token,
    Data,
    Transaction,
    Error
} from "./assets/js/core/index.js";
```

Use selective entry points when only one namespace is needed:

```javascript
import { Registry } from "./assets/js/core/public/registry.js";
import { RPC } from "./assets/js/core/public/rpc.js";
```

Each local entry point re-exports its matching namespace from `https://code.josjis.dev/core/public/`.

## Ownership

The following responsibilities belong to `josjis-code`, not this repository:

- Core managers and their internal dependencies.
- RPC, registry, wallet, token, data, and transaction services.
- AppKit initialization and shared error handling.
- Core implementation tests and internal module structure.

Do not add local copies of shared Core managers here. Implement shared infrastructure in `josjis-code` and expose it through that repository's public API.

## Compatibility

Keep the local `index.js` and `public/*.js` files while website pages use these paths. They are intentionally small forwarding modules, not duplicate Core implementations.
