JosJis Static Assets

This directory contains shared frontend assets used throughout the JosJis website and Web3 ecosystem.

Directory Structure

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

Directory Overview

Directory| Description
"css/"| Shared stylesheets and page-specific styling.
"images/"| Project logos, token images, and static graphics.
"js/"| Shared frontend components, Web3 infrastructure, and application logic.

Asset Guidelines

- Keep files in their appropriate directories.
- Use descriptive, lowercase filenames for new assets.
- Reuse shared stylesheets and JavaScript components where possible.
- Avoid duplicating common functionality across pages.
- Keep page-specific logic in its relevant module.
- Do not include private keys, seed phrases, or confidential credentials in frontend assets.
- Load shared public settings from the central configuration system.

Project Information

Property| Value
Project| JosJis
Token| JJS
Network| Polygon Mainnet
Chain ID| 137
Website| https://josjis.dev/
Repository| https://github.com/josjis-dev/josjis

Architecture

JosJis uses a shared frontend architecture.

- Shared CSS provides consistent page styling.
- Shared JavaScript components provide common interface functionality.
- JosJis Core provides reusable Web3 services.
- Central configuration manages shared public application settings.
- Individual applications maintain their own page-specific functionality.

Development Guidelines

1. Preserve existing directory and module responsibilities.
2. Avoid hardcoding shared contract addresses and network settings.
3. Use centralized configuration for shared public values.
4. Keep JavaScript code compatible with the existing ES module architecture.
5. Ensure asset paths work with the production domain.
6. Do not introduce unnecessary external dependencies.

Related Documentation

- "CSS Documentation" (css/README.md)
- "Images Documentation" (images/README.md)
- "JavaScript Documentation" (js/README.md)

---

JosJis — One token. One community. Many possibilities.
