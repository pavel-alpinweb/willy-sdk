// ... existing code ...
<!-- END:storybook-skills -->

## Willy Design System

- Style architecture resides in `src/styles/` with a public SCSS API exported via `src/styles/_index.scss`.
- Visual theme uses CSS Custom Properties prefixed with `--willy-*`.
- Aesthetic style is Steampunk Industrial / Flat 2D Cartoon: simple geometric silhouettes, no gradients, no highlights, no soft or blurred shadows, opaque solid mechanical depths.
- UI components must consume semantic tokens (`--willy-color-primary`, `--willy-space-*`, etc.) rather than hardcoded raw values.
- Foundations documentation lives in `src/styles/stories/` and covers Colors, Typography, Spacing, Shapes, Shadows, and Motion.

## Code Formatting Rules

- Every statement must end with a semicolon.
- Method calls must be written on a single line.
- Single-statement bodies of conditional statements and loops must omit curly braces and be written on a single line.
- All function signatures must be written on a single line.