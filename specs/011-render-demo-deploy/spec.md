# Feature Specification: Hosted Demo for Stakeholder Testing

**Feature Branch**: `011-render-demo-deploy`

**Created**: 2026-11-30

**Status**: Draft

## Clarifications

### Session 2026-11-30

- Q: Which hosting plan? → A: Free tier (accept cold starts and database expiry; document both).
- Q: How do testers send feedback? → A: A "Give feedback" link in the app that opens an external form set at setup time.
- Q: What happens to tester changes? → A: They persist until the maintainer manually resets the demo.

**Input**: User description: "Demo deployment on Render. Host the whole Ace&Rally POS (frontend, backend, database) on Render so stakeholders can open one public HTTPS link, log in with demo accounts, test the app, and give feedback. Single origin so cookie login works and deep links load on refresh; declared backend dependencies; managed database with automatic migrations; production-safe settings from existing environment variables, HTTPS only; infrastructure described as code so it can be recreated in one step; a repeatable demo-data command with cashier and manager demo accounts and realistic sample data, credentials not committed; Pre-orders stays visible as 'Coming soon'; short deployment and tester instructions in the README. Out of scope: offline mode, custom domain, real customer data, building missing requirements from the gap analysis."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tester opens the link and uses the POS (Priority: P1)

A stakeholder receives one link and a demo login. They open it on a laptop or phone, sign in, and use the POS end to end: record a sale, create a stringing order, look up products and customers, and view analytics. They then report what they found.

**Why this priority**: This is the whole point of the feature. Without a working public link and login, there is no demo to give feedback on.

**Independent Test**: From a device outside the developer's network, open the link, sign in with a demo account, complete a sale, refresh the browser on the sale's detail page, and sign out.

**Acceptance Scenarios**:

1. **Given** the demo is deployed, **When** a tester opens the public link, **Then** the sign-in screen loads over a secure (HTTPS) connection.
2. **Given** a tester has valid demo credentials, **When** they sign in, **Then** they land on the Home dashboard and stay signed in while they navigate.
3. **Given** a signed-in tester is on a deep page such as a sale's detail page, **When** they refresh the browser or open that address in a new tab, **Then** the same page loads instead of a "not found" error.
4. **Given** a tester tries the plain (non-secure) address, **When** the page opens, **Then** they are moved to the secure address.
5. **Given** a tester opens Pre-orders, **When** the page loads, **Then** it says the screen is coming soon and offers no pre-order actions.

---

### User Story 2 - Tester sees realistic data and role differences (Priority: P1)

A tester signs in and sees a store that already has products, customers, past sales and stringing orders. Testers signed in as a cashier cannot do manager-only actions, such as cancelling sales, while testers signed in as a manager can.

**Why this priority**: An empty store gives no useful feedback on lists, the dashboard or analytics. Checking role limits is part of what stakeholders need to confirm.

**Independent Test**: Load the demo data into an empty database, sign in as each demo role, and confirm the lists are populated and that the permitted actions differ.

**Acceptance Scenarios**:

1. **Given** a freshly deployed demo with demo data loaded, **When** a tester opens Inventory, Sales, Stringing, Customers, Home and Analytics, **Then** each shows sample records and none shows only an empty state.
2. **Given** a tester is signed in as the demo cashier, **When** they view a completed sale, **Then** they cannot cancel it.
3. **Given** a tester is signed in as the demo manager, **When** they view the same sale, **Then** they can cancel it.
4. **Given** demo data was already loaded, **When** the load is run again, **Then** no duplicate products, customers or accounts are created.

---

### User Story 3 - Maintainer deploys, redeploys and resets the demo (Priority: P2)

The project maintainer creates the whole demo environment from the repository in one step. Later changes redeploy automatically with database updates applied. Between feedback rounds, the maintainer resets the demo to its starting data.

**Why this priority**: The demo must be cheap to set up, recreate and keep current. Testers depend on it, but they never see this work directly.

**Independent Test**: In a hosting account with no existing resources, follow the README to create the environment from the repository. Then push a change, confirm it deploys, and run the documented reset.

**Acceptance Scenarios**:

1. **Given** a hosting account with no existing resources, **When** the maintainer follows the README, **Then** the app, its database and its settings are created from definitions stored in the repository, with no manual setting of individual configuration values beyond the documented secrets.
2. **Given** a change that adds a database schema update, **When** it is deployed, **Then** the schema update is applied before the new version starts serving testers.
3. **Given** testers have changed the data, **When** the maintainer runs the documented reset, **Then** the demo returns to its starting data and the demo accounts still work.
4. **Given** a deployment fails (for example a failed schema update), **When** the maintainer looks at the host, **Then** the previous working version is still serving testers.

---

### Edge Cases

- **Idle cold start**: if the host has put the app to sleep, the first request after a quiet period may take noticeably longer. The README warns testers about this.
- **Database expiry**: the free database expires after the host's free period. The README states the limit and the steps to recreate the database and reload demo data before or after it expires; all tester data is lost when it expires.
- **Feedback form not set**: if no feedback form address is configured, the "Give feedback" link is hidden instead of leading nowhere.
- **Missing secret**: if a required secret is not set, the app refuses to start with a clear error rather than running with an insecure default.
- **Wrong password**: repeated failed sign-ins on a public link are slowed by the existing login throttling.
- **Concurrent testers**: two testers sharing one demo account, or editing the same record, each see the existing validation and conflict behaviour, and no data is corrupted.
- **Real personal data**: a tester types a real phone number or name. The README and the sign-in page ask testers to use made-up data only.
- **Unknown page address**: the app shows its existing "Not found" page, not a host error page.

## Requirements *(mandatory)*

### Functional Requirements

**Access and hosting**

- **FR-001**: The demo MUST be reachable at one public address that serves both the app screens and the data the screens use, so that signing in and staying signed in work in all supported browsers.
- **FR-002**: The demo MUST be served only over a secure connection. Plain requests MUST be redirected, and sign-in and session cookies MUST only be sent over secure connections.
- **FR-003**: Every app address, including deep links such as a specific sale or order, MUST load correctly on refresh or when opened directly.
- **FR-004**: The demo MUST run with debug output turned off, so testers never see stack traces or internal configuration.
- **FR-005**: The demo MUST only accept requests addressed to its own public host name, and MUST only accept sign-in and changes that come from its own pages.

**Build and configuration**

- **FR-006**: Every server-side software dependency MUST be declared in the repository at a fixed version, so a clean machine can install exactly what the app needs.
- **FR-007**: The whole demo environment (app, database, and how they connect) MUST be described in a file in the repository, so it can be created or recreated in one step.
- **FR-008**: Secrets, including the signing key, database credentials and demo account passwords, MUST NOT be committed. They MUST be either generated by the host or entered by the maintainer at setup time.
- **FR-009**: The app MUST refuse to start if a required secret or setting is missing.
- **FR-010**: Database schema updates MUST be applied automatically on every deploy, before the new version receives traffic. A failed update MUST leave the previous version running.

**Demo data**

- **FR-011**: The project MUST provide a repeatable command that loads demo data, containing:
  - at least two demo staff accounts: a cashier with everyday permissions and a manager with sensitive-action permissions;
  - sample products across every category, including at least one low-stock and one out-of-stock item;
  - sample customers;
  - past sales with mixed statuses (completed, pending payment, cancelled) spread over several weeks, so analytics show trends;
  - stringing orders in each status.
- **FR-012**: Running the demo-data command more than once MUST NOT create duplicates.
- **FR-013**: The maintainer MUST be able to reset the demo to its starting data with one documented action.
- **FR-014**: Demo data MUST be created through the same business rules the app uses (for example, stock changes recorded as stock movements), so the data is internally consistent and reports add up.
- **FR-015**: Demo data MUST be clearly fictional: no real people's names, phone numbers or other personal details.
- **FR-016**: Demo account passwords MUST come from settings supplied at setup time, not from the repository.

**Scope and communication**

- **FR-017**: Pre-orders MUST stay visible in navigation and show a "coming soon" message, with no pre-order actions available.
- **FR-018**: The README MUST document:
  - how to create the demo environment;
  - how to redeploy;
  - how to load and reset demo data;
  - how to give testers their link and logins;
  - known limits (cold starts, database expiry or size limits, shared data visible to all testers, made-up data only).
- **FR-019**: The app MUST show a visible "Give feedback" link, available from every screen after sign-in, that opens an external feedback form in a new tab. The form's address MUST be a setup-time setting. If no address is set, the link MUST be hidden.

**Hosting plan**

- **FR-020**: The demo MUST run on the host's free tier. The README MUST state the free tier's limits that testers and the maintainer will notice (sleep after inactivity, database expiry period) and how to move to a paid plan by changing only the environment definition file.

**Data between feedback rounds**

- **FR-021**: Changes testers make MUST persist until the maintainer runs the documented reset (FR-013). There is no automatic reset.

### Key Entities

- **Demo environment**: the hosted app plus its database and settings, described by one definition file in the repository.
- **Demo staff account**: a sign-in for testers, tied to a role (cashier or manager) that decides which actions are allowed. Its password comes from setup-time settings.
- **Demo dataset**: the fictional products, customers, sales, payments, stock movements and stringing orders loaded by the demo-data command, and restorable by a reset.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A tester with only the link and a demo login can sign in and complete a sale within 5 minutes of opening the link, with no help from the developer.
- **SC-002**: The maintainer can create the full demo environment from the repository in under 30 minutes by following only the README.
- **SC-003**: After a reset, 100% of the main screens (Home, Sales, Inventory, Stringing, Customers, Analytics) show sample records.
- **SC-004**: Refreshing any of 10 sampled deep-link pages loads the intended page every time.
- **SC-005**: Running the demo-data command twice in a row leaves record counts unchanged after the second run.
- **SC-006**: Repository scans find no secrets or demo passwords in committed files.
- **SC-007**: Once the app is awake (the first request after an idle period is excluded), ordinary screens respond within 2 seconds for at least 95% of actions during a feedback session of up to 10 simultaneous testers.
- **SC-008**: Every tester can reach the feedback form from any signed-in screen in one click.

## Assumptions

- The host is Render, as chosen by the user. One managed database instance holds all demo data.
- The host's default public address is used. A custom domain is out of scope.
- Testers number about 10 or fewer and use current Chrome, Safari or Edge on laptops and phones.
- The existing sign-in, permissions and login throttling are reused unchanged. Demo roles map to the permissions the app already defines.
- The database's existing environment-based settings are reused; any extra values the host needs are mapped to them.
- The current local Python version may not be available on the host. If it isn't, the newest supported version that runs the app and its tests is pinned, and that choice is recorded in the plan.
- Offline mode, a custom domain, real customer data, and the missing requirements from the gap analysis (inventory adjustment screens, sale corrections, exports, and so on) are out of scope.
- Pre-orders already shows "This screen is coming soon"; only a check that this still holds is needed.
