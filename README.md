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

### ✅ POS Order Screen
- Dine-in, Takeaway, Delivery orders
- Table management with visual grid
- Menu categories with icons
- Item sizes (Small/Medium/Large/XL)
- Extra options (Extra Cheese, Sauce, etc.)
- Cart with quantity controls
- Automatic total calculation

### ✅ Kitchen Slip Printing
- Auto-prints when order is created
- Prints only new items when added later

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
- **Database:** SQLite (better-sqlite3)
- **Frontend:** Vanilla HTML/CSS/JS
- **Printing:** Electron print API

## Build for Windows

```bash
npm run build
# Creates installer in /dist folder
```
