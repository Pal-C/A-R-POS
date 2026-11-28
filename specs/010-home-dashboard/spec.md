# Feature Specification: Home Dashboard

**Feature Branch**: `010-home-dashboard`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Now let's do the homepage, use this as a reference." The
reference is **Dashboard**: the Home page, subtitled "Your store at a glance — sales, services
and stock". It contains:

- a "Store overview" heading with a date-range button ("NOV 1 – NOV 20, 2026");
- four cards: Sales Revenue ("Nov 1 – Nov 20"), Transactions ("Completed sales this
  period"), Active Stringing ("5 received · 6 in progress") and Ready for Pickup ("Stringing
  orders to collect");
- quick actions: NEW SALE (primary), NEW STRINGING ORDER, VIEW PRE-ORDERS, ADD CUSTOMER;
- a "Sales by day" bar chart ("Last 7 days · Sales revenue (₱)", link "View analytics");
- "Stock alerts" with "2 low stock" and "1 out of stock" chips and products with "N left"
  badges (link "View inventory");
- a "Stringing work queue" table (Order ID, Customer, Racket, String / Tension, Status,
  Balance) with "View all 28 orders".

## Overview

This feature replaces the "Welcome" placeholder on Home with a dashboard for the counter. It
shows how the period is going, what needs attention now (stringing to do and to hand over,
stock running out) and one-click shortcuts to the daily tasks.

Everything shown already exists elsewhere in the app. Home reuses those figures, so they
match:

- sales figures match Analytics (009);
- stock alerts match Inventory (005);
- the work queue and stringing counts match Services (007).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the store at a glance (Priority: P1)

A staff member signs in and lands on Home. Four cards show Sales Revenue and Transactions for
this month to date, and how many stringing orders are being worked on and waiting for pickup
right now.

**Why this priority**: the cards answer "how are we doing and what's waiting" without
opening any other page.

**Independent Test**: seed sales this month and stringing orders in each status. Open Home and
compare the cards with Analytics for the same dates and with the Services status counts.

**Acceptance Scenarios**:

1. **Given** this month's completed sales and paid stringing orders, **When** Home opens,
   **Then** Sales Revenue and Transactions equal the Analytics cards for the same period, and
   Sales Revenue's caption shows the period ("Nov 1 – Nov 20").
2. **Given** 5 orders Received and 6 In Progress, **Then** Active Stringing shows 11 with
   "5 received · 6 in progress". **Given** 3 orders Ready for Pickup, **Then** Ready for
   Pickup shows 3 with "Stringing orders to collect".
3. **Given** the stringing counts reflect orders in any period, **Then** they ignore the
   selected period (they are "right now").
4. **Given** one section's data fails to load, **Then** that section shows an error with
   Retry, and the rest of the page still works.

---

### User Story 2 - Jump to a daily task (Priority: P1)

Four buttons start the most common tasks.

**Why this priority**: Home is the landing page, so the next action must be one click away.

**Independent Test**: click each button and check where it lands.

**Acceptance Scenarios**:

1. **New Sale** opens the Create Sale page. **New Stringing Order** opens the Create
   Stringing Order page. **View Pre-orders** opens Pre-orders.
2. **Add Customer** opens Customers with the Add Customer dialog already open. Closing the
   dialog leaves the Customers list.
3. All four work by keyboard, in the order shown.

---

### User Story 3 - Change the period (Priority: P2)

The date-range button works as on Analytics, with the same quick choices and custom range. It
changes the Sales Revenue and Transactions cards. The choice is kept in the page address.

**Independent Test**: choose Last month. Check the two cards against Analytics for last month,
and check that reloading keeps the choice.

**Acceptance Scenarios**:

1. **Given** the period button, **When** Last month is chosen, **Then** the two sales cards
   update and the button and caption show the new dates.
2. **Then** the Active Stringing and Ready for Pickup cards, the chart, the stock alerts and
   the work queue are unchanged.

---

### User Story 4 - Sales of the last 7 days (Priority: P2)

"Sales by day" shows the last 7 days up to today, one bar per day, labelled with the amount.
The highest day is highlighted. "View analytics" opens Analytics.

**Acceptance Scenarios**:

1. **Given** sales on the last 7 days, **Then** the chart matches Analytics' daily chart for
   those days.
2. **Given** no sales in the last 7 days, **Then** it shows "No sales in the last 7 days".

---

### User Story 5 - See stock that needs reordering (Priority: P2)

"Stock alerts" shows how many active products are low and how many are out of stock, then
lists the most urgent ones: out of stock first, then the lowest stock.

**Acceptance Scenarios**:

1. **Given** 2 low-stock and 1 out-of-stock product, **Then** the chips read "2 low stock" and
   "1 out of stock". The list shows the out-of-stock product with a dark "0 left" badge, then
   the low-stock ones with yellow "N left" badges. Each shows its name and type · brand
   ("String · Yonex").
2. **Given** more than 5 alert products, **Then** at most 5 are listed. "View inventory" opens
   Inventory.
3. **Given** no alerts, **Then** the card says "All products are in stock".

---

### User Story 6 - The stringing work queue (Priority: P2)

"Stringing work queue" lists open stringing orders (Received, In Progress, Ready for Pickup):
Ready for Pickup first, then In Progress, then Received, oldest first within each. It shows up
to 5 rows. "View all N orders" opens Services. Clicking an order opens its details.

**Acceptance Scenarios**:

1. **Given** open orders in each status, **Then** rows are ordered Ready → In Progress →
   Received, oldest first in each group. Columns are Order ID, Customer (or "Walk-in"),
   Racket, String / Tension ("Nano 7 @ 25 lbs"), Status badge and Balance.
2. **Given** completed or cancelled orders, **Then** they are not in the queue.
3. **Given** no open orders, **Then** it says "No stringing orders in progress".
4. **When** a row's order ID is clicked, **Then** Services opens with that order's details.

---

### Edge Cases

- **New day:** the 7-day chart and "today" follow the store's time zone (Asia/Manila).
- **A period too long for daily grouping** doesn't matter here: the cards only need totals, so
  the page requests a coarser grouping for long periods.
- **Very long names** are truncated with the full text on hover, as in the other tables.
- **Missing figures:** while loading, cards show placeholders.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Home MUST show the title "Home", the subtitle "Your store at a glance — sales,
  services and stock" and a "Store overview" section heading.
- **FR-002**: Sales Revenue (highlighted) and Transactions MUST use the same figures and rules
  as the Analytics cards (009 FR-008, FR-009) for the selected period. The Transactions caption
  reads "Completed this period", because the count includes paid stringing orders.
- **FR-003**: The period MUST default to this month to date. It MUST use the Analytics period
  picker and its quick choices, and be kept in the URL (`from`, `to`).
- **FR-004**: Active Stringing = Received + In Progress orders, captioned
  "N received · M in progress". Ready for Pickup = Ready orders. Both are current counts,
  independent of the period.
- **FR-005**: Quick actions MUST link to Create Sale, Create Stringing Order, Pre-orders and
  Customers with Add Customer open. New Sale uses the primary style.
- **FR-006**: "Sales by day" MUST show the 7 days ending today, using the Analytics bar chart
  (labels, highlight, screen-reader table). It links to Analytics.
- **FR-007**: Stock alerts MUST show the low-stock and out-of-stock counts and up to 5
  products: out of stock first, then low stock by quantity. Each has an "N left" badge. It
  links to Inventory.
- **FR-008**: The work queue MUST list up to 5 open orders ordered Ready → In Progress →
  Received, oldest first. It links to Services ("View all N orders", N = all orders) and to
  each order's details.
- **FR-009**: Each section MUST load on its own, with loading, empty and error (Retry) states.
  One failing section MUST NOT hide the others.
- **FR-010**: Home MUST be read-only and available to every signed-in staff member. It shows
  no cost or profit figures.

### Key Entities

No new data. Home reads: the analytics report (009), stringing status counts and the order
list (007), and the inventory summary, low-stock and out-of-stock lists (005).

## Success Criteria *(mandatory)*

- **SC-001**: Every number on Home matches the page it comes from (Analytics, Services,
  Inventory) for the same moment and period.
- **SC-002**: Home shows all sections within 1.5 seconds on a typical store machine.
- **SC-003**: Each daily task starts within one click from Home.
- **SC-004**: The page passes automated accessibility checks.

## Assumptions

- The "Synced" indicator and user badge are part of the existing app shell. The POS item in
  the reference's sidebar is a separate feature.
- The chart is always the last 7 days, as its caption says. The period button changes only
  the two sales cards.
- The work queue is ordered oldest first so the longest-waiting rackets are seen first.
- Pre-orders is still a placeholder page. The button links to it anyway.
