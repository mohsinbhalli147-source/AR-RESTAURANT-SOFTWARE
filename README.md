# MAXRO POS — Restaurant Management System

A complete offline POS and management system for pizza & fast food restaurants.

## Setup Instructions

### Prerequisites
- Node.js 18+ installed
- Windows 10/11

### Installation

```bash
# 1. Extract the project folder
# 2. Open terminal/cmd in project folder
# 3. Install dependencies
npm install

# 4. Start the application
npm start
```

### First Login
- **Username:** admin
- **Password:** admin123

> Change password in User Management after first login.

---

## Features

### ✅ Professional POS Screen
- Vertical category sidebar with item counts
- Searchable item grid
- Table grid strip — click a table to load its existing open order or start a new one
- Persistent cart — add items to the same open order, no new order each time
- Live timer showing how long an order has been open (turns red after 30 min)
- Kitchen slip prints **only new/unprinted items** — add items later, only the new ones print
- Item sizes (Small/Medium/Large/XL) and extras (cheese, sauces, etc.)
- Automatic total calculation with tax

### ✅ Kitchen Slip Printing
- Prints only items not yet sent to kitchen (marked with a green "NEW" tag)
- Already-printed items show a "printed" tag and are skipped
- Marks items as printed after sending, so they won't reprint

### ✅ Payment System
- Cash, Online, Bank Transfer, Wallet
- Automatic change calculation
- Receipt printing with PAID stamp
- WhatsApp bill sending

### ✅ Menu Management
- Categories with icons and colors
- Items with sizes and extra options
- Recipe system for inventory deduction

### ✅ Inventory System
- Raw material tracking
- Low stock alerts
- Auto-deduction via recipes

### ✅ Reports
- Daily and monthly sales reports
- Sales by order type
- Top selling items
- Profit & loss summary

### ✅ Other Modules
- Customer database
- Delivery tracking with rider assignment
- Expense management
- User management with roles
- Database backup/restore
- Settings (name, currency, tax, etc.)

---

## Tech Stack
- **Framework:** Electron.js
- **Database:** SQLite (better-sqlite3) — offline/primary
- **Sync:** Firebase Realtime Database — online mirror across devices
- **Frontend:** Vanilla HTML/CSS/JS
- **Printing:** Electron print API

## Dual-Database Architecture (Offline-First)

MAXRO POS uses **two databases** working together — no backend server required:

### 1. SQLite (Local Source of Truth)
- Always available, even fully offline.
- All reads happen from SQLite for instant response.
- Stored in `userData/maxro_pos.db`.

### 2. Firebase Realtime Database (Online Sync)
- Mirrors key collections (`orders`, `order_items`, `tables`, `daily_counters`) so all devices stay in sync.
- **Write-through:** every local write (new order, add items, payment, close counter) is pushed to Firebase immediately.
- **Remote listeners:** changes made on *other* devices are merged back into local SQLite via `onValue` listeners.
- If offline, Firebase SDK queues writes and resumes automatically on reconnect.

### Online/Offline Indicator
A colored dot in the titlebar shows live sync status:
- 🟢 Green = online, syncing to cloud
- ⚫ Gray = offline, working locally

### Setting Up Firebase
The Firebase config is in `database/firebase.js`. To use your own project:
1. Create a Firebase project at https://console.firebase.google.com
2. Enable **Realtime Database** (choose region).
3. Replace the `firebaseConfig` object in `database/firebase.js` with your project config (must include `databaseURL`).
4. Set database rules (see below).

### Recommended Realtime Database Rules
```
{
  "rules": {
    ".read": "auth != false",
    ".write": "auth != false",
    "presence": {
      "$deviceId": {
        ".write": "auth != false"
      }
    }
  }
}
```
> For a small trusted team, you can use test rules (`".read": true, ".write": true`) during setup, then lock down with auth.

---

## Daily Counter System

A daily counter tracks cash flow for each business day:

1. **Open Counter** — at start of day, enter opening cash amount.
2. **During the day** — the counter shows live sales total, order count, and expected cash (= opening + cash sales).
3. **Close Counter** — at end of day, count the physical cash, enter it. The system computes the difference (counted − expected) and saves the day's settlement.
4. **History** — view past days with opening, sales, expected, counted, and difference.

Orders are automatically linked to the open counter of the day they're created.

---

## Build for Windows

```bash
npm run build
# Creates installer in /dist folder
```
