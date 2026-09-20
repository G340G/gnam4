# Gnam v11

Static GitHub Pages meal-planning app.

## Files
- `index.html`
- `styles.css`
- `app.js`

## Design goals
- No runtime API calls.
- Presets always render a calendar before optional enrichment.
- Expiry dates are hard constraints for eligible recipes.
- Prices are stored on canonical ingredients, so the same ingredient keeps the same unit price across presets.
- Spices and herbs required by a recipe are explicit ingredients.
- Fruit is a real inventory item and day complement.
- Clicking a meal shows quantities, full instructions, and a day-level nutrition explanation.
- Nutrition thresholds are intentionally elastic; a menu is not blocked by tiny macro deviations.

## Publish
Upload the three files to the root of a GitHub Pages repository. Settings → Pages → Deploy from branch → `main` → `/ (root)`.
