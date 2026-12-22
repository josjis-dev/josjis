
/*
 * ============================================================
 * Project: josjis
 * File: assets/css/example.css
 * Description: Styles for the example component.
 *
 * Responsibilities:
 * - Define component layout.
 * - Define component appearance.
 * - Maintain responsive behavior.
 *
 * Dependencies:
 * - Shared layout styles.
 * ============================================================
 */

/* ------------------------------------------------------------
   Component Layout
------------------------------------------------------------ */

.example-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ------------------------------------------------------------
   Component Elements
------------------------------------------------------------ */

.example-title {
  font-size: 1.25rem;
  font-weight: 600;
}

/* ------------------------------------------------------------
   Responsive Layout
------------------------------------------------------------ */

@media (max-width: 768px) {
  .example-container {
    gap: 12px;
  }
}
