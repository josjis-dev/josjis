HTML Template

Use this template as a starting point when creating a new HTML page in the josjis repository.

Replace the example file paths, page title, metadata, CSS files, and JavaScript entry point according to the actual page location and requirements.

1. HTML File Structure

Example file: "about.html"

/*
  ============================================================
  Project: josjis
  File: about.html
  Description: Provides the website about page.

  Dependencies:
  - Shared application configuration, when required.
  - Shared layout components.
  - Shared Core public modules, when required.
  - Page-specific CSS and JavaScript.

  Entry Point:
  - Page-specific JavaScript module, when required.
  ============================================================
*/

<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

  <meta name="theme-color" content="#0c0914">
  <meta
    name="description"
    content="Page description goes here."
  >

  <title>Page Title | josjis</title>

  <!-- Shared Styles -->
  <link rel="stylesheet" href="assets/css/style.css">

  <!-- Page-Specific Styles -->
  <link rel="stylesheet" href="assets/css/page.css">

  <!-- Shared Application Components -->
  <script type="module" src="https://code.josjis.dev/components/header.js"></script>
  <script type="module" src="https://code.josjis.dev/components/footer.js"></script>
  <script type="module" src="assets/js/components.js"></script>
</head>

<body>
  <!-- Shared Header Target -->
  <div data-josjis-header></div>

  <!-- Main Page Content -->
  <main class="page-name">
    <!-- Page content -->
  </main>

  <!-- Shared Footer Target -->
  <div data-josjis-footer></div>

  <!-- Page Entry Point -->
  <script type="module" src="assets/js/page.js"></script>
</body>
</html>

2. HTML Requirements

Every new HTML page should follow these requirements:

- Use "<!DOCTYPE html>".
- Set the document language with 'lang="en"'.
- Include UTF-8 character encoding.
- Include a responsive viewport declaration.
- Set a meaningful page title.
- Include a relevant meta description.
- Use the shared stylesheet when the page belongs to the main josjis website.
- Load the shared website shell from josjis-code when the page uses the shared header and footer.
- Provide the required header and footer target elements when using their automatic initialization.
- Load shared component modules only when required.
- Use page-specific CSS only when necessary.
- Load JavaScript using "type="module"".
- Keep page content inside a semantic "main" element.
- Use semantic HTML elements where appropriate.

3. Shared Application Integration

The josjis project uses shared application components and centralized configuration.

Follow these rules:

- Do not recreate shared header or footer implementations inside individual pages.
- Do not duplicate shared component functionality.
- Use the existing shared JavaScript modules when required.
- Load central configuration from "https://code.josjis.dev/config/config-loader.js" when required.
- Import Web3 services from the public Core entry points published at "https://code.josjis.dev/core/public/".
- Do not create separate wallet connections, AppKit instances, or RPC implementations inside individual pages.
- Use the designated shared header and footer target attributes.

Shared layout targets:

Attribute| Purpose
"data-josjis-header"| Header insertion target
"data-josjis-footer"| Footer insertion target

Example:

<body>
  <div data-josjis-header></div>

  <main class="page-name">
    <!-- Page content -->
  </main>

  <div data-josjis-footer></div>
</body>

The shared module paths must be adjusted according to the HTML file's directory.

4. CSS Integration

Use the shared stylesheet for common application styling.

Example:

<link rel="stylesheet" href="assets/css/style.css">
<link rel="stylesheet" href="assets/css/page.css">

Rules:

- Avoid duplicating styles already defined in shared CSS.
- Keep page-specific styles in the page's own stylesheet.
- Use lowercase kebab-case for CSS class names.
- Avoid inline styles unless there is a clear technical reason.
- Verify relative stylesheet paths before deployment.

5. JavaScript Integration

Load the page entry point as an ES module.

Example:

<script type="module" src="assets/js/page.js"></script>

Rules:

- Keep application logic outside HTML.
- Use JavaScript modules.
- Import shared functionality from the published josjis-code public URLs.
- Use only the required Core public entry points.
- Avoid inline JavaScript except for small page-specific bootstrap or redirect logic when necessary.
- Do not hardcode contract addresses, RPC endpoints, or shared application configuration.
- Do not initialize duplicate wallet connections, AppKit instances, or RPC providers.
- Load only the modules required by the page.

6. Accessibility and Maintainability

Every page should:

- Use semantic HTML elements.
- Provide meaningful labels for form controls.
- Include descriptive alternative text for informative images.
- Use appropriate heading levels.
- Avoid unnecessary nested elements.
- Keep HTML structure readable and maintainable.
- Avoid duplicate element IDs.
- Ensure interactive elements are accessible by keyboard.
- Use appropriate button types and form attributes.

7. Final Checklist

Before committing a new HTML page, verify:

- [ ] Correct document structure.
- [ ] Correct relative file paths.
- [ ] Page title and metadata are defined.
- [ ] Shared CSS is loaded where required.
- [ ] Shared header and footer modules are loaded where required.
- [ ] Header target uses "data-josjis-header".
- [ ] Footer target uses "data-josjis-footer".
- [ ] Shared component modules are loaded where required.
- [ ] Page-specific CSS is loaded where required.
- [ ] JavaScript uses ES modules.
- [ ] Web3 functionality uses the shared Core public APIs.
- [ ] No duplicated shared functionality.
- [ ] No duplicate wallet or AppKit initialization.
- [ ] No hardcoded shared configuration.
- [ ] Responsive layout and accessibility are considered.
- [ ] All referenced files exist.

---

Important: This template is a structural reference, not a requirement to use every shared module on every page. Include only the dependencies required by the page. Always verify relative paths, shared component targets, and module requirements before deployment.
