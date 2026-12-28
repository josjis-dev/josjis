# Shared Core Integration

The website imports shared Core modules directly from `https://code.josjis.dev/core/`.

Use focused entry points for page modules:

```js
import { Registry } from "https://code.josjis.dev/core/public/registry.js";
import { RPC } from "https://code.josjis.dev/core/public/rpc.js";
```

The Core implementation and public entry points are maintained in the `josjis-code` repository. Do not add local Core implementation or compatibility facades here.
