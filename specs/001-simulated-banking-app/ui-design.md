# UI Design Contract: Simulated Banking Starter App

**Feature:** 001-simulated-banking-app  
**Status:** implemented  
**Version:** 1.0  
**Sources:** `spec.md`, `review.md`, `plan.md`, and the Phase 1 UI task

## 1. Purpose and Scope

Create a calm, trustworthy banking-style interface that is unmistakably a local simulation. This contract covers:

- login and registration;
- desktop and mobile app shell;
- account dashboard and activity;
- add-demo-funds flow;
- recipient lookup and transfer review/confirmation;
- loading, empty, validation, API error, and success states;
- keyboard, focus, announcement, and responsive behavior.

No real bank connection, payment method, card, cash-out, or real-money action is included.

## 2. Design System

### 2.1 Tooling

- **Stack:** React 19.3.1, TypeScript 7.0.2, Vite 8.4.1.
- **Component approach:** project-owned accessible primitives using semantic HTML and CSS. Do not add an unapproved component or icon library.
- **Icons:** use simple inline SVG icons with `aria-hidden="true"`, or text symbols only where meaning remains clear. Avoid decorative icon-only controls unless the accessible label is explicit.
- **Shadcn/UI:** not initialized; no `components.json` or existing design system exists. Use a small reusable local component set because no UI framework was approved.

### 2.2 Foundation

- **Page background:** `#F6F8FA` — 60% of the interface.
- **Surface/card/sidebar:** `#FFFFFF` — 30% of the interface.
- **Primary brand:** deep ink navy `#17324D`.
- **Accent:** muted blue `#2563EB` — reserved for primary actions, focused interactive elements, selected navigation, and the transfer confirmation primary CTA.
- **Success:** `#166534` on `#DCFCE7`.
- **Error:** `#B42318` on `#FEE4E2`.
- **Warning/simulation:** `#854D0E` on `#FEF3C7`.
- **Muted text:** `#526174`.
- **Subtle border:** `#D8E0E8`.
- **Strong text:** `#172033`.

The primary accent must never be used for large decorative surfaces or as the persistent banner background. The persistent banner uses the warning palette because it communicates demo scope.

All text/background combinations must meet WCAG 2.2 AA. Minimum normal-text contrast is 4.5:1 and large-text contrast is 3:1.

### 2.3 Spacing

Use an 8-point scale:

- 4px — hairline gaps, icon offsets;
- 8px — compact element gaps;
- 16px — standard control and card padding;
- 24px — section spacing;
- 32px — large section gaps;
- 48px — page-level spacing;
- 64px — maximum desktop section separation.

No spacing value outside this scale. Controls are at least 44px tall. Desktop cards use 16px or 24px padding; mobile cards use 16px.

### 2.4 Typography

Use a local/system sans-serif stack: `Inter, "Segoe UI", Arial, sans-serif`. Do not introduce a remote font.

Declare exactly four sizes:

- 28px / 34px / 700 — page and balance heading emphasis;
- 20px / 24px / 600 — card titles and mobile page headings;
- 16px / 24px / 400 — body copy and form controls;
- 14px / 20px / 500 — labels, metadata, buttons, and table/status text.

Use at most two weights: 400 and 600. The 28px balance/page heading may use 700 only as an unavoidable display emphasis, but 600 is preferred. Numeric balance text uses tabular numerals.

## 3. App Shell

### 3.1 Persistent Simulation Notice

Every protected screen and every auth screen displays a persistent horizontal banner beneath the header:

**"Demo money only — balances and transactions are fictional. No real money or payment methods are used."**

- Desktop: 48px minimum height, full content width, icon on the left, one or two lines of copy.
- Mobile: full viewport width beneath the header, 56px minimum height, copy wraps within 16px side padding.
- Never dismissible.
- Must not be replaced by route-specific notices; route notices supplement it.
- Sticky at the top on desktop and mobile after the app header, so it remains visible while page content scrolls.
- Use `role="note"` and warm warning styling. Do not use `role="alert"` because it should not interrupt the page.

### 3.2 Desktop Layout

- Header height: 72px.
- Header: app mark "Demo Bank" in 20px semibold, small `SIMULATED` badge, current user email, and `Sign out`.
- Left navigation width: 240px, border-right 1px, background white.
- Navigation destinations: Dashboard, Activity, Add demo funds, Transfer.
- Main content width: max 1120px, centered in the remaining area.
- Main page padding: 32px 32px 48px.
- Primary dashboard grid: 2fr 1fr for balance and quick actions, followed by the activity section.
- Navigation item height: 48px, 8px radius, 16px horizontal padding.
- Active item: pale-blue background and 3px navy/blue left indicator.

### 3.3 Mobile Layout

- Header height: 64px.
- Header app mark and account menu/sign-out action remain visible.
- Navigation is a fixed bottom bar with exactly four destinations: Dashboard, Activity, Add funds, Transfer.
- Bottom bar height: 64px plus safe-area inset. Each item uses an icon above a 14px label.
- Mobile content padding: 16px 16px 96px.
- Cards are full width with 16px padding and 12px radius.
- No two-column desktop grids on viewports below 768px.
- Tables become labeled activity cards; never require horizontal scrolling.
- Fixed/floating controls must preserve 16px from the screen edge and 8px from the bottom bar.

### 3.4 App States

- Authenticated routes require the app shell.
- Unauthenticated routes use a centered 420px auth card on a soft neutral background with no side navigation and no bottom navigation.
- Session expiry: preserve the intended route, end the session, and redirect to login with `Your session ended. Sign in again.` Use a polite status announcement.

## 4. Login and Registration

### 4.1 Layout

- Single card on desktop; full-width card with no outer frame on narrow screens.
- Brand header above the card: "Demo Bank" and `SIMULATED BANKING DEMO`.
- Auth tabs or segmented switch: `Sign in` and `Create account`.
- Default desktop card width: 420px; mobile width: 100%, with 16px outer padding.
- Persistent demo banner remains below the auth page header.

### 4.2 Copy

- Login heading: `Welcome back`
- Login submit: `Sign in`
- Registration heading: `Create your demo account`
- Registration submit: `Create account`
- Helper: `This account stores demo data only. Do not reuse a real banking password.`
- Generic invalid-login error: `Email or password is incorrect.`

Do not say "bank", "deposit", or "verified" in a way that could imply real financial service.

### 4.3 Form Behavior

Fields:

1. Email
   - accessible label `Email address`;
   - `type="email"`, `autocomplete="email"`, `inputmode="email"`;
   - normalize surrounding whitespace in the UI and leave final normalization to the API.
2. Password
   - accessible label `Password`;
   - login `autocomplete="current-password"`;
   - registration `autocomplete="new-password"`;
   - show/hide password control is optional. If shown, it is a 44px labeled button with `aria-pressed`.

Validation:

- Validation happens inline after blur and again on submit.
- Email format error: `Enter a valid email address.`
- Duplicate/used-email response: `An account with this email already exists.`
- Password error: use only the exact server/client policy copy, not vague "invalid password."
- Invalid credentials never reveal whether the email exists.
- Move focus to the first invalid field and associate it with `aria-describedby`.
- Put field errors in a 14px red text block with a small error icon; do not rely on color alone.
- Disable submit only while a valid request is in flight, not merely while fields are empty.

### 4.4 Accessibility

- The heading is the page's `h1`.
- Tabs use the WAI-ARIA tab pattern only if implemented as tabs; otherwise use real links to separate routes.
- Pressing Enter in the form submits.
- On success, announce `Signed in successfully.` or `Account created and signed in.` and move to the dashboard `h1`.
- On API failure, announce the error once in a status region and keep focus on the submit button or first relevant field.

## 5. Dashboard

### 5.1 Balance Card

Page heading: `Dashboard`

The balance card contains:

- eyebrow: `Simulated account balance`;
- 28px INR amount;
- optional account owner email in muted text;
- two primary actions: `Add demo funds` and `Transfer demo funds`.

Example format:

`₹12,345.67`

The card must state:

**"This balance is fictional and cannot be withdrawn or used outside this app."**

No credit/debit card mockups, account number, CVV, routing number, or bank logo.

### 5.2 Quick Actions

- `Add demo funds` — primary filled button.
- `Transfer demo funds` — secondary outlined button.
- Both use 44px height and remain side by side only above 640px.
- Below 640px, stack in equal-width rows.
- Transfer action is unavailable or visually disabled if the balance is ₹0.00, with helper text `Add demo funds before making a transfer.`

### 5.3 Activity Section

Heading: `Recent activity`

- Desktop: activity list in cards or a 3-column list with date, description, and amount.
- Mobile: each transaction becomes a full-width card/list row.
- Newest transaction first.
- Show only the signed-in user's activity.
- Funding transaction: `Demo funds added`
- Outgoing transfer: `Transferred to <recipient email>`
- Incoming transfer: `Received from <sender email>`
- Date format: `3 Dec 2026, 2:30 PM`, locale `en-IN`.
- Amount formatting: positive incoming `+₹1,000.00`; outgoing `-₹500.00`; funding `+₹5,000.00`.
- Use paired text and sign, not red/green alone.
- Show at most five recent items on the dashboard with `View all activity` linking to Activity.

### 5.4 Dashboard Empty State

If balance is ₹0.00 and no activity:

- icon in 48px pale-blue circle;
- heading `No activity yet`;
- copy `Add demo funds to create activity, then transfer them to another registered demo account.`
- primary action `Add demo funds`.

Do not show "No transactions found" alone.

## 6. Activity Page

- Page heading: `Activity`.
- Filters are not required for this scope. No scope expansion is added.
- Desktop list uses clear rows or cards with minimum 72px height.
- Each row communicates type, counterparty where applicable, status, date, and signed INR amount.
- Initial and subsequent loading use skeleton rows, not a blank page.
- Empty state copy: `No demo transactions yet. Add demo funds or receive a transfer to get started.`
- API error: `We couldn't load your activity. Try again.` with a `Retry` button.
- Pagination/cursor: show `Load more` only when the API reports another page. Loading text: `Loading more activity…`.

## 7. Add Demo Funds

### 7.1 Entry and Layout

- Route heading: `Add demo funds`.
- Two-column desktop form: 640px form panel + 320px preview/notice panel.
- Mobile: one column with preview below the form.
- The preview card is labeled `Demo balance preview`.
- Input label: `Amount`;
- Prefix: `₹`;
- `type="text"`, `inputmode="decimal"`, because the UI must accept and validate decimal text without floating-point parsing.
- Placeholder: `0.00`.
- Helper: `Enter an amount up to ₹100,000.00. Maximum two decimal places.`
- Submit: `Add demo funds`.

### 7.2 Demo Disclosure

A warning card in the form footer states:

**"This action adds fictional funds to your app balance only. It does not move real money, use a bank or payment method, or make a deposit."**

### 7.3 Validation

Reject and explain:

- empty: `Enter an amount.`
- zero/negative/malformed: `Enter a positive amount with no more than two decimal places.`
- more than two fractional digits: `Use no more than two decimal places.`
- over ₹100,000.00: `Enter ₹100,000.00 or less per operation.`
- server rejection: show the server's safe message in the form status region and preserve the amount.

The UI displays `₹` and two decimals in the preview as the user types. Preview math is informational only; the API remains authoritative.

### 7.4 Submission

- Submit label changes to `Adding demo funds…` and is disabled while pending.
- Keep inputs enabled or disable the form consistently while pending; preferred: disable the submit and amount field to prevent duplicate submissions.
- Prevent duplicate sends with a pending-state lock.
- Success: close or navigate to dashboard, announce `Demo funds added. <formatted amount> was added to your simulated balance.`
- Update balance and activity only from the returned API state or a successful refetch.
- Do not show a fake progress percentage or imply bank settlement.

## 8. Transfer Flow

### 8.1 Transfer Form

Route heading: `Transfer demo funds`

Desktop two-column layout:

- 640px form card;
- 320px account summary/notice.

Fields:

1. Recipient
   - Label `Recipient email`;
   - `type="email"`, `autocomplete="off"`, `inputmode="email"`;
   - Helper `Enter an email for a registered demo account. Suggestions appear after 3 characters.`
   - After a 300ms debounce and three typed characters, show up to five authenticated, prefix-matching registered demo emails, excluding the current user.
   - Use a keyboard-accessible combobox/listbox: Arrow Up/Down moves the active option, Enter selects, Escape closes, and pointer selection fills the field without submitting.
   - Announce loading, no matches, and lookup-unavailable states politely. Suggestions are optional; lookup failure must not block manually entering a known email.
2. Amount
   - Label `Amount`;
   - ₹ prefix, decimal keyboard, placeholder `0.00`;
   - Helper `Available demo balance: ₹X.XX. Maximum ₹100,000.00 per transfer.`

Primary action: `Review transfer`.

The first step must not submit a monetary mutation.

### 8.2 Validation

- missing recipient: `Enter the recipient's email address.`
- malformed recipient: `Enter a valid recipient email address.`
- recipient missing on server: `No demo account uses this email.`
- self-transfer: `You cannot transfer demo funds to your own account.`
- invalid amount: `Enter a positive amount with no more than two decimal places.`
- over max: `Enter ₹100,000.00 or less per transfer.`
- insufficient funds: `This transfer exceeds your available demo balance.`
- API errors: preserve recipient and amount and show a safe form-level error.

### 8.3 Transfer Review

The Review transfer action opens a review panel or route step without changing balances.

Review card:

- heading `Review transfer`;
- rows:
  - `From` — current user's email;
  - `To` — normalized recipient email;
  - `Amount` — 28px INR value;
  - `New simulated balance` — calculated only as a preview from the API-returned balance; label it explicitly as preview.
- yellow demo notice:
  `This is a fictional transfer between app accounts. No real money will move.`
- primary: `Confirm demo transfer`;
- secondary: `Edit details`.

Do not permit browser-back ambiguity; the browser may navigate back to the form while retaining entered values, or the app may use a review state within the route.

### 8.4 Confirmation

When confirmed:

- disable `Confirm demo transfer` and show `Processing demo transfer…`.
- prevent a second submission, including Enter and rapid clicks.
- on success, show a prominent success card:
  - heading `Demo transfer complete`;
  - copy `₹X.XX sent to <recipient email>.`;
  - `View activity` primary;
  - `Back to dashboard` secondary.
- announce `Demo transfer complete. ₹X.XX was sent to <recipient email>.`
- navigate to Activity or success state within the transfer route.
- on failure, return to the review state, preserve details, show `Transfer not completed. <safe reason>`, and re-enable confirm.

No "wire sent", "payment complete", "settled", or real banking terminology is used.

## 9. Loading, Empty, and Error States

### 9.1 Loading

- Initial dashboard: header/banner remain fixed; show two skeleton cards and three activity skeleton rows.
- Initial Activity: show six 72px skeleton rows.
- Forms: fields remain visible. Submit shows a spinner and text.
- Never replace the entire page with only a spinner.
- Skeleton elements use `#E8EDF3`, a restrained pulse, and `prefers-reduced-motion: reduce` disables pulse.
- API requests under 500ms still should use no artificial delay.

### 9.2 Empty

Dashboard and Activity use the exact copy defined above. Empty states include one relevant CTA and never imply that a financial institution has no account.

### 9.3 API Errors

Use a consistent level of detail:

- form-level: inline card under the submit row;
- dashboard: replace dynamic section with an error panel and `Retry`;
- auth: generic credential error or safe server error;
- network: `We couldn't reach the demo service. Check that the app is running and try again.`
- unauthorized/session: redirect to login and announce session ended;
- unexpected server: `Something went wrong. Please try again.`

Error panels use icon plus heading plus action. Do not expose stack traces or internal IDs.

### 9.4 Success

Success feedback uses:

- pale green surface;
- dark green text;
- 16px icon or check mark;
- concise heading and action.

Examples:

- `Demo funds added`;
- `Demo transfer complete`;
- `Signed out`;

## 10. Focus and Keyboard Contract

- Logical DOM and visual order match; no positive `tabindex`.
- Visible focus ring: 3px `#93C5FD` outside plus 1px `#2563EB` inner outline, offset 2px.
- Skip link appears as the first tab stop and targets `#main-content`.
- Escape closes review/confirmation secondary dialogs if a modal pattern is used. Prefer inline route state to avoid unnecessary modal complexity.
- Modal behavior, if introduced: trap focus, return focus to trigger on close, and label with `aria-labelledby`.
- Page navigation moves focus to the main `h1` after route changes.
- Form validation moves focus to the first invalid field.
- Success route/status moves focus to the success heading or announces via status region.
- Sign out is keyboard accessible and uses a real button.
- All icon-only controls have `aria-label` or visually hidden text.
- Bottom navigation on mobile supports Tab and Enter/Space according to native link/button semantics.

## 11. Status Announcements

- Use one persistent live region for route and operation status:
  - `role="status" aria-live="polite" aria-atomic="true"`.
- Use field-linked `aria-describedby` and `aria-invalid="true"` for form errors.
- Form-level errors use `role="alert"` only for immediate submit failures; avoid duplicate live announcements.
- Do not announce the entire demo banner on every route change.
- Balance updates should announce a concise result: `Demo balance updated to ₹X.XX.`
- Loading state on submit uses `aria-busy="true"` on the form and text in the live region.
- No visually obscured error text is sufficient without an associated accessible label.

## 12. INR Formatting

Store and transmit amounts as integer paise. Render client-side with `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 })`.

Examples:

- ₹100,000.00
- ₹12,345.67
- ₹0.00
- +₹5,000.00 for incoming/funding
- -₹500.00 for outgoing

Do not format paise in cents, use ₹ text plus an English decimal, or calculate authoritative balance values from floating-point strings.

For API/JS parsing, integer paise must be derived by validated decimal text or server-provided integer paise. The UI must not use parsed JavaScript floats for mutation decisions.

## 13. Responsive and Motion Contracts

### 13.1 Breakpoints

- Small: 0–639px.
- Medium: 640–767px.
- Tablet: 768–1023px.
- Desktop: 1024px and above.

At widths 768px and above:

- show desktop sidebar;
- hide bottom navigation;
- keep the main content within 1120px.

At widths below 768px:

- hide desktop sidebar;
- show bottom navigation;
- use one-column cards and stacked actions.

### 13.2 Motion

- Route/fade transitions: 120ms maximum, opacity only.
- Button hover: 120ms background/border transition.
- Avoid layout animation, balance counters, and celebratory motion.
- `prefers-reduced-motion: reduce` removes transitions and skeleton animation.

## 14. Component Inventory

Required reusable components:

- `AppHeader`;
- `DemoBanner`;
- `DesktopSidebar`;
- `MobileBottomNav`;
- `AuthCard`;
- `TextField`;
- `PasswordField`;
- `PrimaryButton`;
- `SecondaryButton`;
- `BalanceCard`;
- `ActivityList`;
- `ActivityRow`;
- `EmptyState`;
- `LoadingSkeleton`;
- `ErrorPanel`;
- `SuccessPanel`;
- `DemoNotice`;
- `AmountField`;
- `TransferReview`;

No additional UI modules or product scope.

## 15. Copywriting and Confirmation

### 15.1 Primary Actions

- Login: `Sign in`
- Register: `Create account`
- Funding: `Add demo funds`
- Transfer form: `Review transfer`
- Transfer confirmation: `Confirm demo transfer`

### 15.2 Status and Retry

- Retrying account: `Retry`
- Loading: `Loading…`
- No activity: as specified in sections 5.4 and 6.
- Errors: problem plus next action, never only an error code.

### 15.3 Destructive Actions

No destructive financial action exists in this scope. Sign-out is the only session-ending action and should not require a confirmation dialog. On sign-out, redirect to login and announce `Signed out successfully.`

## 16. Verification Scenarios

The implementation and browser tests should verify:

- 360px, 768px, 1024px, and 1440px layouts have no horizontal overflow.
- Banner remains visible on auth, dashboard, activity, add-funds, and transfer states.
- Mobile bottom navigation remains usable above the safe-area and viewport boundary.
- Keyboard-only login/register, funding, review, confirmation, sign-out, retry, and edit flows.
- Skip-link behavior and route changes place focus predictably.
- Every field has a label and validation is announced once.
- Dashboard and Activity never show another user's data.
- Empty, loading, API error, success, insufficient-funds, missing-recipient, malformed-amount, and over-limit states are rendered.
- INR values always have en-IN grouping and exactly two decimal places.
- Transfer Review shows all details before confirmation and performs no mutation.
- Add Funds and Transfer surfaces contain clear no-real-money copy.
- A 200% zoom/resized 320px viewport remains usable and readable.
