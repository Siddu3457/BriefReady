# Accessibility

Target: WCAG 2.2 level AA. This file records what was checked and how, so it can be repeated.

## Automated check
`axe-core` (rules: wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice) was run in the browser on all five steps, in light and dark mode, including the empty-input error state and the client-reply state. Result: 0 violations.

axe could not compute contrast for the gradient count cards (it reports them as "needs review"). Checked by hand: white text on amber-700 is 5.0:1, on emerald-800 7.6:1, on rose-800 8.4:1, all at least 4.5:1.

To repeat: `npm run dev`, open the app, load `node_modules/axe-core/axe.min.js` in the console and call `axe.run()` on each step. Turn off animations first (`* { animation: none !important }`), because axe reads colours mid-fade otherwise.

## What the app does
- Status is never colour alone: every label has a symbol (✓ ? ✕) and text, and highlighted phrases are underlined solid (Confirmed) or dotted (Unclear).
- Skip link to the main content; one `h1`, then `h2`/`h3` in order.
- Moving between steps moves focus to the new step's heading.
- A `role="status"` region announces errors, copy and download results, and how many open items a reply updated.
- Every input has a label; the input and reply boxes are linked to the status message.
- Focus ring is visible in light and dark mode (amber-700 and amber-400). Placeholders and input borders meet 4.5:1 and 3:1.
- Checkboxes and buttons are at least 24 px (WCAG 2.2, 2.5.8).
- `prefers-reduced-motion` turns off every animation: fades, hover lifts, count-ups and the confetti. The "show the proof" pulse keeps a static outline instead.
- Success messages (copied, downloaded, updated) appear in a toast inside an always-present `role="status"` region, so screen readers announce them; problems stay in the status line beside the buttons.
- Ctrl/⌘ + Enter submits the request and the reply boxes (declared with `aria-keyshortcuts`).
- Light or dark follows the system setting unless the user picks one. Dark mode uses soft tints; contrast was re-checked with axe in both themes.
- No horizontal scrolling at 320 px wide, on every step.

## Not done / limits
- No test with a real screen reader (NVDA, VoiceOver) or with real users who rely on assistive technology.
- Highlighted phrases in the client's message have a tooltip (`title`) with the decision name, but a screen reader reads the phrase without its label. The same information is in the Check step's lists.
- English only. No text-size setting beyond the browser's own zoom.
