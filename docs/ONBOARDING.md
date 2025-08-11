# Post-OAuth Onboarding

Capture legal assent and Texas-only confirmation immediately after Google sign-in.

## Goals
- Ensure users accept TOS and Disclaimers and confirm Texas jurisdiction before accessing gated features.
- Persist legal flags server-side.

## Page: onboarding.html
- Steps:
  1) Show summary with links to `terms.html` and `disclaimers.html`.
  2) Checkboxes: "I agree to the Terms of Service", "I acknowledge the Disclaimers", "I am a Texas resident or a Texas-based business".
  3) Submit → POST `/user/update_legal` to store timestamps.
  4) Redirect to `education.html` (or previous target) on success.

## API
- POST `/user/update_legal` → body: `{ acceptedTos: true, acceptedDisclaimers: true, texasOnlyConfirmed: true }`
- Requires Authorization header.

## UX/Accessibility
- Clear, concise language and links to full documents.
- Keyboard accessible; labels tied to inputs; error messages with aria-live.

## Acceptance Criteria
- Users without legal flags are always routed to onboarding.
- Flags persisted and reflected in `/user/me`.
- Rejection routes user back to `signin.html` without granting access.
