# Feature Specification: Customer Screens

**Feature Branch**: `008-customer-ui`

**Created**: 2026-11-28

**Status**: Clarified

**Input**: User description: "Now let's do the customer frontend. Use these images as reference."
The four references are:

- **View Customer List**: the Customers list with search, filter, Add Customer and per-row
  edit/remove actions
- **Add Customer**: dialog with Customer Name, Contact # and Address (optional)
- **Edit Customer**: the same dialog, prefilled with the customer's details
- **Delete Customer**: Remove Customer dialog with a required reason and an "Are you sure?"
  confirmation checkbox

## Overview

This feature replaces the Customers placeholder with working screens. It uses the design system,
app shell and patterns from features 005 (Inventory), 006 (Sales) and 007 (Stringing). Staff
can:

- browse customers in a paged table showing name, number of sales, address and contact number;
- search by name or contact number, and filter by status (active / removed);
- add a customer through a dialog;
- edit a customer's name, contact number and address through the same dialog;
- remove a customer through a confirmation dialog that requires a reason.

The customer backend (feature 001) already provides the customer list, search, create, edit,
archive (soft removal, reversible, keeps all history) and a permanent delete that is only
allowed for customers with no history. The references show some details that the backend does
not provide today:

- the number of sales per customer in the list;
- the address in the list;
- a reason for removal.

These become additions to the existing customer list and removal actions (FR-017 to FR-019).
"Remove" in the UI is one action that the system resolves: a customer with no history is
permanently deleted, and a customer with any history is archived. Archived customers leave the
default list and customer pickers, and their sales, stringing orders and pre-orders stay linked
and unchanged (see Clarifications).

## Clarifications

### Session 2026-11-28

- Q: What does "Remove Customer" do to the customer and their sales? → A: If the customer has
  no history (no sales, stringing orders or pre-orders), they are permanently deleted. If they
  have any history, they are archived instead: hidden from lists and pickers, all records stay
  linked, and the removal can be undone with Restore. A reason is recorded either way.
- Q: Is Contact # required in the Add/Edit dialog? → A: No, it is optional (same as feature 001
  and the inline customer picker).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a customer (Priority: P1)

A staff member opens Customers from the sidebar and sees a table of active customers ordered by
name, with each customer's name, number of sales, address and contact number. They type part of
a name or phone number into the search box and the table narrows to matching customers. They
page through results with the numbered pagination below the table, which also shows "Showing
X–Y of N customers".

**Why this priority**: Looking up a customer (to confirm a number, check how often they buy, or
find them before editing) is the most frequent customer task and the base every other story
builds on.

**Independent Test**: With customers in the system, open Customers, verify the columns and
counts, search by name and by phone number, change pages, and confirm the footer text matches.

**Acceptance Scenarios**:

1. **Given** 42 active customers, **When** staff open Customers, **Then** the first page of
   customers is shown ordered by name, and the footer reads "Showing 1–20 of 42 customers" with
   page buttons 1, 2 and 3.
2. **Given** a customer with 5 sales, **When** the list loads, **Then** that customer's Sales
   column shows 5.
3. **Given** customers "Natasha Hams" and "Annie Franks", **When** staff type "nat", **Then**
   only Natasha Hams is listed and the footer and pagination reflect the filtered count.
4. **Given** a customer with contact number 0998 257 2933, **When** staff type "09982572933" or
   "2572933", **Then** that customer is listed.
5. **Given** no customer matches the search, **When** results return, **Then** an empty state
   explains that no customers match and offers to clear the search.
6. **Given** a customer with no address or no contact number, **When** the list loads, **Then**
   the empty cell shows a dash rather than blank space.

---

### User Story 2 - Add a customer (Priority: P1)

A staff member clicks "+ ADD CUSTOMER". The Add Customer dialog opens with Customer Name,
Contact # (placeholder "09XX XXX XXXX") and Address (optional). They fill it in and click
CREATE CUSTOMER. The dialog closes, a confirmation appears, and the new customer appears in the
list.

**Why this priority**: Registering customers is required before they can be linked to sales,
stringing orders and pre-orders by name.

**Independent Test**: Add a customer through the dialog and confirm they appear in the list and
can be found by search.

**Acceptance Scenarios**:

1. **Given** the Add Customer dialog, **When** staff enter a name and contact number and click
   CREATE CUSTOMER, **Then** the customer is created, the dialog closes, a success message names
   the customer, and the list refreshes to include them.
2. **Given** the Customer Name is empty or only spaces, **When** staff click CREATE CUSTOMER,
   **Then** the dialog stays open and shows "Enter the customer name." next to the field.
3. **Given** a contact number with letters, **When** staff submit, **Then** the server's
   message is shown next to Contact # and nothing is saved.
4. **Given** another active customer already has the same contact number, **When** the customer
   is created, **Then** the success message also warns that the number is shared and names the
   other customer(s); creation is not blocked.
5. **Given** staff have typed into the dialog, **When** they click CANCEL or press Escape,
   **Then** the dialog closes and nothing is saved.
6. **Given** staff press CREATE CUSTOMER, **When** the request is in progress, **Then** the
   button shows a busy state and cannot be pressed again.

---

### User Story 3 - Edit a customer (Priority: P2)

A staff member clicks the pencil icon on a customer row. The Edit Customer dialog opens with the
customer's name, contact number and address filled in. They change a field and click SAVE
CHANGES. The dialog closes, a confirmation appears and the row shows the new details.

**Why this priority**: Keeping contact details correct matters, but happens less often than
lookup and creation.

**Independent Test**: Edit a customer's contact number and address and confirm the list shows
the new values.

**Acceptance Scenarios**:

1. **Given** a customer row, **When** staff click its pencil icon, **Then** the Edit Customer
   dialog opens titled "Edit Customer" with the current name, contact number and address
   prefilled and a SAVE CHANGES button.
2. **Given** staff change the address and click SAVE CHANGES, **Then** only the changed fields
   are saved, the dialog closes, a success message appears and the row shows the new address.
3. **Given** staff clear the name, **When** they click SAVE CHANGES, **Then** the dialog shows
   "Enter the customer name." and nothing is saved.
4. **Given** the customer has an email or notes recorded elsewhere, **When** they are edited
   here, **Then** those values are left unchanged.
5. **Given** staff make no changes, **When** they click SAVE CHANGES, **Then** the dialog
   closes without an error.

---

### User Story 4 - Remove a customer (Priority: P2)

A staff member clicks the X icon on a customer row. The Remove Customer dialog opens with a
required "Reason for removal" text area and a checkbox "Are you sure? Customers with no sales or orders are
deleted permanently; others are hidden and can be restored." The REMOVE CUSTOMER button stays disabled until a reason is
entered and the box is checked. On confirm, a customer with no history is permanently deleted;
a customer with history is archived. Either way they leave the active list and the reason is
recorded with who removed them, when, and which outcome applied.

**Why this priority**: Duplicate or stale customer records clutter search and pickers; removing
them is needed but is a less frequent, permission-gated task.

**Independent Test**: Remove a customer who has sales; confirm they leave the default list,
appear under the "Removed" filter, and their sales still show them. Remove a customer with no
history; confirm they are gone entirely.

**Acceptance Scenarios**:

1. **Given** a customer row, **When** staff click the X icon, **Then** the Remove Customer
   dialog opens naming the customer, with an empty reason and an unchecked confirmation box.
2. **Given** the reason is empty (or only spaces) or the box is unchecked, **Then** REMOVE
   CUSTOMER is disabled.
3. **Given** a customer with sales, stringing orders or pre-orders, a reason and a checked box,
   **When** staff click REMOVE CUSTOMER, **Then** the customer is archived, the success message
   names them and says their history was kept and they can be restored, and they no longer
   appear in the default list.
4. **Given** a customer with no history, a reason and a checked box, **When** staff click REMOVE
   CUSTOMER, **Then** the customer is permanently deleted, the success message says so, and
   they no longer appear under any filter.
5. **Given** an archived customer, **When** anyone views a sale, stringing order or pre-order that
   was linked to them, **Then** the record still shows that customer.
6. **Given** a staff member without permission to remove customers, **When** they view the
   list, **Then** the X icon is not shown for them, and the server rejects any removal attempt
   they make.
7. **Given** a customer with no history and a staff member who may archive but not permanently
   delete customers, **When** they remove the customer, **Then** the customer is archived
   instead of deleted.
8. **Given** the customer was already removed by someone else, **When** staff confirm, **Then**
   the dialog shows the server's message and the list refreshes.

---

### User Story 5 - Filter by status and restore a removed customer (Priority: P3)

A staff member clicks FILTER and chooses Active (default), Removed, or All. Removed customers
show a "Removed" badge. A user with permission can restore a removed customer from its row.

**Why this priority**: Correcting an accidental removal is rare but must be possible without
database access.

**Independent Test**: Filter to Removed, restore a customer, and confirm they return to the
active list.

**Acceptance Scenarios**:

1. **Given** the FILTER menu, **When** staff choose Removed, **Then** only removed customers are
   listed, each with a "Removed" badge, and the FILTER button shows that a filter is active.
2. **Given** a removed customer and a user with permission, **When** they click Restore on its
   row and confirm, **Then** the customer becomes active again.
3. **Given** a filter and a search, **When** both are set, **Then** results satisfy both, and
   changing either returns to page 1.

---

### Edge Cases

- The list fails to load (network or server error): an error state with a Retry action is shown
  instead of the table.
- The page number in view no longer exists after a removal or a narrowing search (e.g. last
  customer on page 3 removed): the list moves to the last available page.
- Very long names or addresses: the text is truncated with an ellipsis in the table and shown
  in full on hover; the dialog shows the full value.
- A customer is edited by someone else while the dialog is open: the save applies the submitted
  fields (last write wins), matching the existing backend.
- The session expires while a dialog is open: the app's existing sign-in handling applies; the
  dialog does not report a false success.
- A customer with no sales shows 0 in the Sales column.
- Removed customers are excluded from customer search in POS, Stringing and Pre-order pickers,
  as they already are today.

## Requirements *(mandatory)*

### Functional Requirements

**List**

- **FR-001**: The Customers page MUST replace the current placeholder at the Customers sidebar
  item, with the title "Customers" and the subtitle "View customers and their details."
- **FR-002**: The list MUST show, per customer: Name, Sales (number of sales), Address and
  Contact No., plus row actions edit (pencil) and remove (X), ordered by name.
- **FR-003**: The Sales count MUST count the customer's sales that are not drafts, using the
  same rule as the customer summary from feature 001, so the number matches everywhere.
- **FR-004**: The search box ("Search by name, number") MUST filter by name or by contact
  number using the existing search rules, applied after the user pauses typing.
- **FR-005**: The FILTER control MUST offer Active (default), Removed and All, and show when a
  non-default filter is active.
- **FR-006**: The list MUST be paged with the project's standard page size, show "Showing X–Y
  of N customers", and offer numbered page buttons; search and filter changes MUST return to
  page 1.
- **FR-007**: The list MUST define loading, empty (no customers yet / no matches), error (with
  retry) and populated states, using the shared table and state components.
- **FR-008**: Search, filter and page MUST be kept in the page address so that reload and
  browser back restore the same view.

**Add / Edit**

- **FR-009**: "+ ADD CUSTOMER" MUST open the Add Customer dialog with Customer Name (required),
  Contact # (placeholder "09XX XXX XXXX") and Address (optional), and buttons CANCEL and CREATE
  CUSTOMER.
- **FR-010**: The pencil icon MUST open the same dialog titled "Edit Customer", prefilled with
  the customer's current name, contact number and address, with buttons CANCEL and SAVE
  CHANGES.
- **FR-011**: The dialog MUST validate that the name is not blank before submitting and MUST
  show server validation messages next to the matching field (or as a single alert when not
  field-specific).
- **FR-012**: Editing MUST send only the fields shown in the dialog; email and notes MUST NOT
  be changed by this dialog.
- **FR-013**: After a successful create or edit, the dialog MUST close, a success message MUST
  name the customer, and the list (and the sidebar customer count) MUST refresh. If other
  active customers share the contact number, the message MUST warn and name them.

**Remove / Restore**

- **FR-014**: The X icon MUST open the Remove Customer dialog naming the customer, with a
  required "Reason for removal" text area (placeholder "Required: e.g. duplicate record") and
  the checkbox "Are you sure? Customers with no sales or orders are deleted permanently; others are hidden and can be restored.", and
  buttons CANCEL and REMOVE CUSTOMER.
- **FR-015**: REMOVE CUSTOMER MUST stay disabled until the reason contains non-space text and
  the checkbox is checked.
- **FR-016**: Removing MUST be a single action that the server resolves in one step: if the
  customer has no sales (including drafts), stringing orders or pre-orders, and the user may
  permanently delete customers, the customer MUST be permanently deleted; otherwise the
  customer MUST be archived. Archived customers leave the default list and customer pickers,
  and their sales, stringing orders, pre-orders and payments MUST stay linked and unchanged.
  The result MUST say which outcome applied, and the success message MUST reflect it.
- **FR-017**: The system MUST store the removal reason with the audit record for both outcomes
  (archived or deleted), with who and when; the record MUST survive a permanent delete. The reason MUST be required (non-blank) and limited to a reasonable length (500
  characters).
- **FR-018**: Remove and Restore MUST require the existing archive permission; permanent
  deletion additionally requires the existing delete permission. The UI MUST hide Remove and
  Restore for users without the archive permission, and the server MUST reject them.
- **FR-019**: The customer list MUST provide each customer's address and sales count in a single
  page request, without one extra lookup per row.
- **FR-020**: Removed customers MUST show a "Removed" badge and, for permitted users, a Restore
  action with a confirmation step.

**General**

- **FR-021**: All dialogs MUST be operable by keyboard: focus starts in the first field,
  Enter submits when valid, Escape cancels, and focus returns to the triggering row action on
  close.
- **FR-022**: Screen text MUST use the shared terminology ("Customer", "Contact #", "Sales") and
  shared formatters for any dates shown.

### Key Entities

- **Customer**: a person the shop serves. Name (required), contact number, address, plus email
  and notes (not edited on these screens), active/removed status. Shown in the list with a
  derived **sales count**.
- **Customer removal record**: an append-only audit entry for an archive, delete or restore, with the
  customer, the acting staff member, the time and — new in this feature — the reason given for
  removal.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff can find an existing customer by name or number in under 10 seconds from
  opening the Customers page.
- **SC-002**: Staff can add a new customer in under 30 seconds using only the keyboard.
- **SC-003**: 100% of removals have a non-blank reason, the acting staff member and a time
  recorded.
- **SC-004**: After a customer with history is removed, 100% of the customer's previous sales, stringing orders and
  pre-orders still show the customer.
- **SC-005**: The customer list loads a page in under 1 second on a typical store machine with
  1,000+ customers.
- **SC-006**: The Sales count shown in the list matches the customer's sales history count in
  100% of checked cases.

## Assumptions

- "Remove" deletes customers with no history and archives the rest (see Clarifications). The
  confirmation text from the mockup is kept as written.
- The Edit dialog reuses the Add layout from the mockup, with the title "Edit Customer" and the
  button "SAVE CHANGES" (the mockup's "Add Customer / CREATE CUSTOMER" on the edit screen is
  treated as a copy-paste).
- The Address placeholder in the mockup ("e.g. Astrox 88D Pro") is a copy-paste from the
  stringing form; a realistic placeholder (e.g. "e.g. Cebu City") is used instead. Likewise the
  removal reason placeholder becomes "Required: e.g. duplicate record".
- Contact # is optional (confirmed in Clarifications); it is validated for allowed characters
  only.
- Page size follows the project standard (20 per page); the mockup's 8 rows per page is
  illustrative.
- A customer detail/history page is out of scope; the backend history endpoints remain for a
  later feature.
- The FILTER control offers only status (Active / Removed / All); other filters are out of
  scope.
- Any signed-in staff member may view, add and edit customers (as today); remove and restore
  require the archive permission.
