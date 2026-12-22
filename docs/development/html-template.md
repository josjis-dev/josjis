HTML Template

Use this template as a starting point when creating a new HTML page in the josjis project.

Replace the example file paths, page title, metadata, CSS files, and JavaScript entry point according to the actual page location and requirements.

1. HTML File Structure

Example file: "member/staking/index.html"

<!--
  ============================================================
  Project: josjis
  File: member/staking/index.html
  Description: Main staking dashboard page.

  Dependencies:
  - Central application configuration.
  - Shared layout components.
  - Core Web3 architecture.
  - Page-specific CSS and JavaScript.

  Entry Point:
  - member/staking/staking.js
  ============================================================
-->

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
  <link rel="stylesheet" href="../../assets/css/style.css">

  <!-- Page-Specific Styles -->
  <link rel="stylesheet" href="./page.css">

  <!-- Shared Application Components -->
  <script type="module" src="../../assets/js/header.js"></script>
  <script type="module" src="../../assets/js/footer.js"></script>
  <script type="module" src="../../assets/js/components.js"></script>
</head>

<body>
  <main class="page-name">
    <!-- Page content -->
  </main>

  <!-- Page Entry Point -->
  <script type="module" src="./page.js"></script>
</body>
</html>

2. HTML Requirements

Every new HTML page should follow these requirements:

- Use "<!DOCTYPE html>".
- Set the document language with "lang="en"".
- Include UTF-8 character encoding.
- Include a responsive viewport declaration.
- Set a meaningful page title.
- Include a relevant meta description.
- Use the shared stylesheet when the page belongs to the main josjis website.
- Load shared header, footer, and component modules when required by the page.
- Use page-specific CSS only when necessary.
- Load JavaScript using "type="module"".
- Keep page content inside a semantic main element.
- Use semantic HTML elements where appropriate.

3. Shared Application Integration

The josjis project uses shared application components and centralized configuration.

Follow these rules:

- Do not recreate shared header or footer implementations inside individual pages.
- Do not duplicate shared component functionality.
- Use the existing shared JavaScript modules when required.
- Use the central configuration loader instead of hardcoding shared application settings.
- Use the Core architecture for Web3 functionality.
- Do not create separate wallet connections, AppKit instances, or RPC implementations inside individual pages.

Shared module paths must be adjusted according to the HTML file's directory.

4. CSS Integration

Use the shared stylesheet for common application styling.

Example:

<link rel="stylesheet" href="../../assets/css/style.css">
<link rel="stylesheet" href="./page.css">

Rules:

- Avoid duplicating styles already defined in shared CSS.
- Keep page-specific styles in the page's own stylesheet.
- Use lowercase kebab-case for CSS class names.
- Avoid inline styles unless there is a clear technical reason.

5. JavaScript Integration

Load the page entry point as an ES module.

Example:

<script type="module" src="./page.js"></script>

Rules:

- Keep application logic outside HTML.
- Use JavaScript modules.
- Import shared functionality from the appropriate project modules.
- Use the central Core entry point for Web3 operations.
- Avoid inline JavaScript.
- Do not hardcode contract addresses, RPC endpoints, or shared application configuration.

6. Accessibility and Maintainability

Every page should:

- Use semantic HTML elements.
- Provide meaningful labels for form controls.
- Include descriptive alternative text for informative images.
- Use appropriate heading levels.
- Avoid unnecessary nested elements.
- Keep HTML structure readable and maintainable.
- Avoid duplicate element IDs.

7. Final Checklist

Before committing a new HTML page, verify:

- [ ] Correct document structure.
- [ ] Correct relative file paths.
- [ ] Page title and metadata are defined.
- [ ] Shared CSS is loaded where required.
- [ ] Shared components are integrated where required.
- [ ] Page-specific CSS is loaded where required.
- [ ] JavaScript uses ES modules.
- [ ] Web3 functionality uses the existing Core architecture.
- [ ] No duplicated shared functionality.
- [ ] No hardcoded shared configuration.
- [ ] Responsive layout and accessibility are considered.
- [ ] All referenced files exist.

---

Important: This template is a structural reference, not a requirement to use every shared module on every page. Include only the dependencies required by the page and always verify relative paths before deployment.
