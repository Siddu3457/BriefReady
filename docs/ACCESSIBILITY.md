# Accessibility

Target: WCAG 2.2 level AA. This file records what was checked and how, so it can be repeated. Last updated for the current design (grey frame, indigo accent, glass sign-in panel).

## Automated checks

**axe-core** (rules wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice) ran in the browser, in light and dark mode, on: the welcome page, the demo, Paste, Review, Brief, Ask, Update, AI settings, How it works, Sign in, Sign up, Forgot password, Check email, and Account. **No violations** were reported. To repeat: `npm run dev`, open a page, load `node_modules/axe-core/axe.min.js` in the console and call `axe.run()`. Turn animations off first (`* { animation: none !important }`), because axe can read colours mid-transition.

**Lighthouse** (Chrome 159, headless, against the local dev site, 2026-12-11): **Accessibility 100 and Best Practices 100** on the welcome page, the demo and the sign-up page. Performance and SEO were not run. To repeat: Chrome DevTools, Lighthouse tab, "Analyze page load" (or `npx lighthouse "http://localhost:5173/#/signup" --only-categories=accessibility,best-practices`).

**Limits of the automated checks.** Neither tool can compute text contrast through the translucent glass bubbles on the sign-in panel (axe lists them as "needs review"). They were checked by hand for the worst case: where a glass sphere drifts behind a chat bubble, white-on-indigo text stays at about 5.2:1 or better in dark mode, and dark text on the light glass stays far above 4.5:1 in light mode. The panel's decorative content is hidden from screen readers.

## What the app does
- Status is never colour alone: every label has its own icon and its word. On the sign-in preview, Confirmed is a solid pill, Unclear an outline and Missing a dashed outline. In the client's message, Confirmed phrases have a solid underline and Unclear phrases a dotted one.
- Skip link to the main content; one `h1` per screen, then `h2` in order. Moving between steps moves focus to the new heading.
- A `role="status"` region announces errors, copy and download results, and how many open items a reply updated. Toasts are announced the same way.
- Every input has a label. Form errors name the field and say how to fix it. The password rule is shown before typing.
- Visible focus ring (2 px, theme-coloured) on everything. Placeholders meet 4.5:1 and input borders meet 3:1.
- Buttons, links and checkboxes are at least 24 px, and the main controls 44 px.
- `prefers-reduced-motion` turns off every animation: arrow slides, the idle pulse, the drifting bubbles, fades and the confetti.
- The account menu, the mobile drawer and the dialogs work with the keyboard: Escape closes them and focus returns to the control that opened them.
- Ctrl/⌘ + Enter submits the request and reply boxes (declared with `aria-keyshortcuts`).
- Light or dark follows the system unless the user picks one, including on the sign-in pages. Both themes were checked with axe.
- On desktop the whole interface renders at 80% size (`zoom: 0.8` at 1024 px and wider); phones and tablets keep full size. Browser zoom still works on top of it.
- No horizontal scrolling at 375 px on any screen checked.

## Not done / limits
- No test with a real screen reader (NVDA, VoiceOver) or with people who rely on assistive technology.
- Highlighted phrases in the client's message have a tooltip (`title`) with the decision name, but a screen reader reads the phrase without its label. The same information is in the grouped findings on the Review screen.
- The 80% desktop scale makes small text smaller (the smallest text is 12–13 px before scaling). Body text stays at 16–17 px before scaling.
- English only.
