# AR-RESTAURANT-SOFTWARE — Repository Knowledge

## Project Overview
MAXRO POS — Electron.js restaurant management system (pizza/fast food).
No backend server. Offline-first architecture with dual databases.

## Architecture (Current)
- **SQLite (better-sqlite3)**: Local source of truth, always available, fast.
- **Firebase Realtime Database**: Online mirror for cross-device sync.
- **Write-through sync**: local SQLite writes push to Firebase immediately.
- **Remote listeners**: changes from other devices merge back into SQLite via `onValue`.
- **Presence**: `.info/connected` path detects online/offline; device presence written.

### Key Files
- `database/connection.js` — SQLite schema + seed data. Tables include `daily_counters`, `orders` (with `counter_id`), `order_items` (with `printed` flag).
- `database/firebase.js` — Firebase init, presence, write-through push functions, remote→SQLite merge functions.
- `ipc/counter.handlers.js` — Daily counter open/close/status/history.
- `ipc/order.handlers.js` — Order CRUD with Firebase push on every write.
- `main.js` — Initializes SQLite + Firebase, registers IPC handlers, sends `sync-status` events.
- `preload.js` — Exposes `getCounterStatus/openCounter/closeCounter/getCounterHistory/onSyncStatus` to renderer.
- `src/js/pos.js` — Professional POS: vertical category sidebar, table grid strip, live timer, persistent cart, kitchen slip (new/unprinted items only).
- `src/js/counter.js` — Daily counter UI page.
- `src/css/main.css` — Added `.pos-layout-pro`, `.pos-cat-sidebar`, `.live-timer`, `.counter-*`, `.sync-indicator` styles.

## Known Gotchas / Bugs Fixed
1. **`connectedRef` does not exist** in modular Firebase SDK (`firebase/database`). Use `ref(db, '.info/connected')` + `onValue` instead.
2. **SQLite boolean binding**: better-sqlite3 rejects JS `boolean` values. Convert to `1`/`0` explicitly (see seed data `item[4] ? 1 : 0`).
3. **SQL double-quotes**: SQLite treats `"now"` as a column identifier. Use single-quotes for string literals: `date('now', '-30 days')`.
4. **Named Firebase app**: `initializeApp(config, 'maxro-pos')` requires `getDatabase(app)` to access; default app won't work.

## Firebase Config
Config is hardcoded in `database/firebase.js` (user-provided). databaseURL points to asia-southeast1 region.

## DB Schema Notes
- `daily_counters`: id, counter_date, opened_at, closed_at, opened_by, closed_by, opening_cash, expected_cash, counted_cash, difference, status, order_count, total_sales, notes
- `orders`: added `counter_id INTEGER` column (links order to daily counter)
- `order_items`: has `printed INTEGER DEFAULT 0` flag (0 = new/unprinted, 1 = sent to kitchen)

## Daily Counter Flow
1. Open: set opening_cash → status='open'
2. During day: live expected_cash = opening_cash + sum(cash paid orders)
3. Close: enter counted_cash → difference = counted - expected → status='closed'

## Kitchen Slip Logic
`printKitchenSlip()` filters `order.items.filter(i => !i.printed)`, prints only those, then calls `markItemsPrinted` to set printed=1. Prevents re-printing already-sent items.

## Testing Approach
- Can't run Electron GUI headless (no xvfb/display in sandbox).
- Test main-process logic via `node -e` scripts with a fake `app` object (`{ getPath: () => '/tmp/test' }`).
- Firebase sync verified: write order → read back from RTDB → confirmed `FIREBASE_SYNC_WORKING`.
- Counter handlers verified: open → status → close → history all return correct values.

## Build / Run
- `npm start` — launches Electron app.
- Dependencies: electron@25, better-sqlite3@^12, firebase@^12.17, bcrypt@^5.1, electron-store@^8.1
- Node v22.23.2

## Git
- Remote: github.com/mohsinbinali147-source/AR-RESTAURANT-SOFTWARE.git
- Default branch: main. Create descriptive feature branches for work.
