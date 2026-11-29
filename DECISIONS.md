# Project decisions

## Blueprint and rationale
- Blueprint: `laravel-inertia-vue`
- Rationale: Add Laravel session authentication (register, login, logout) and account-owned design persistence while keeping guest creation frictionless and preserving existing designs.

## Runtimes and versions
- inertia: 3.0.0
- tailwind: 4.0.0
- vue: 3.5.0
- laravel: 13.0.0
- php: 8.4.0

## Data, storage and deploy
- Data: Add nullable user_id foreign key on designs table (backward compatible during candidate/stable overlap) plus standard users table for session authentication. Designs are scoped by user_id when signed in, or hashed studio_owner session token with user_id IS NULL for guests; registering or logging in automatically claims unclaimed guest session designs onto the user account.
- Deploy: hosted-app

## UI kit, icons and tokens
- UI kit: shadcn-vue
- Icon family: lucide
- Tokens: follow the starter design tokens; adapt identity to the product.

## Capabilities and licenses
- (none yet)

## Contracts and exceptions
- (none)

## Validation and known limitations
- Validation: Pest feature tests (>=80% backend coverage), Vitest unit tests, and Playwright end-to-end browser verification of registration, saving, logging out, logging back in, and reopening designs.
- Limitations: Email password reset and email verification flows are omitted in this minimal delivery; users authenticate with email and password.
- Guides in use:
- vue-core
- playwright-core
- untasked-deploy-contract
- laravel-auth
- laravel-migrations

## Next delivery
User registration, login, logout, and account-bound design persistence with guest design claiming.
