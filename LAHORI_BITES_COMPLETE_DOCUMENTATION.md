# LAHORI BITES – Restaurant Management System

Complete saved documentation for the work completed so far: **Phase 1, Phase 2, and Phase 3**.

Project root:

```text
C:\Users\Administrator\Downloads\Web_Technologies_Lab_Task_1_2\Lahori Bites
```

---

## 1. Project Overview

LAHORI BITES is a two-panel restaurant management platform:

1. **Admin / Restaurant Owner Panel** – sidebar navigation.
2. **Customer Panel** – top navigation on desktop, bottom navigation on mobile.

It is **not** a conventional food delivery app.

### Technology Stack

- Frontend: React + Vite + Tailwind CSS v4 + React Router
- Backend: Node.js + Express.js
- Database: MongoDB + Mongoose
- Auth: JWT with bcrypt password hashing
- Currency: Pakistani Rupees (`Rs.`)

### Design Tokens

Defined in `frontend/src/index.css`:

```css
--color-cream: #FFF8EF;
--color-charcoal: #141414;
--color-accent: #E8640C;
--color-gold: #D6A84F;
--color-danger: #701F2B;
--color-ink: #252525;
```

Also included:

- Cream background
- Charcoal navigation chrome
- Orange-amber primary accent
- Muted gold secondary accent
- Burgundy danger / low-balance alert
- White cards with subtle borders, rounded corners, and soft shadows
- Poppins font

---

## 2. Folder Structure

```text
Lahori Bites/
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── src/
│       ├── index.js
│       ├── config/
│       │   └── db.js
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── khataController.js
│       │   ├── menuController.js
│       │   └── orderController.js
│       ├── middleware/
│       │   └── auth.js
│       ├── models/
│       │   ├── User.js
│       │   ├── KhataAccount.js
│       │   ├── KhataTransaction.js
│       │   ├── Counter.js
│       │   ├── MenuItem.js
│       │   └── Order.js
│       └── routes/
│           ├── auth.js
│           ├── admin.js
│           ├── khata.js
│           ├── menu.js
│           └── orders.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── context/
        │   └── AuthContext.jsx
        ├── lib/
        │   └── api.js
        ├── components/
        │   ├── layout/
        │   │   ├── AdminLayout.jsx
        │   │   ├── CustomerLayout.jsx
        │   │   └── RouteGuards.jsx
        │   └── ui/
        │       ├── Button.jsx
        │       ├── Input.jsx
        │       ├── Card.jsx
        │       ├── StatusBadge.jsx
        │       ├── KPIStatCard.jsx
        │       ├── Modal.jsx
        │       ├── Drawer.jsx
        │       ├── LoadingState.jsx
        │       ├── EmptyState.jsx
        │       ├── LogoMark.jsx
        │       └── PlaceholderPage.jsx
        └── pages/
            ├── admin/
            │   ├── AdminLogin.jsx
            │   ├── AdminDashboard.jsx
            │   ├── AdminCustomers.jsx
            │   ├── AdminMenu.jsx
            │   └── AdminPOS.jsx
            └── customer/
                ├── CustomerLogin.jsx
                ├── CustomerRegister.jsx
                ├── CustomerHome.jsx
                ├── CustomerKhata.jsx
                ├── CustomerMenu.jsx
                └── CustomerOrders.jsx
```

---

## 3. Environment Setup

File: `backend/.env`

```env
PORT=5000
MONGO_URI=your-mongodb-connection-string
JWT_SECRET=your-long-random-secret
```

Important notes:

- `.env.example` is included as a template.
- The backend now loads `.env` relative to the backend files, so it works even if the server is started from another folder.
- The frontend uses Vite proxy: `/api` → `http://localhost:5000`.
- MongoDB Atlas / replica set is required for multi-document transactions used by khata and order flows.

---

## 4. Commands

Run these from the project root.

### First-time install

```powershell
cd ".\backend"
npm install
cd "..\frontend"
npm install
```

### Seed database

```powershell
cd ".\backend"
npm run seed
```

### Start backend

```powershell
cd ".\backend"
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### Start frontend

In a second terminal:

```powershell
cd ".\frontend"
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Production frontend build check

```powershell
cd ".\frontend"
npm run build
```

---

## 5. Test Credentials

### Admin

```text
Email:    admin@lahoribites.pk
Password: admin123
Login:    /admin/login
```

### Approved customer with active khata and mess

```text
Email:        ayesha@lahoribites.pk
Password:     customer123
Khata Number: KH-1042
Balance:      Rs. 1,000
Login:        /login
```

### Pending customers

```text
Usman Farooq
Email:    usman.farooq@example.com
Password: pending123
Status:   pending

Hira Mansoor
Email:    hira.mansoor@example.com
Password: pending123
Status:   pending
```

Pending customers cannot log in until approved by an admin.

---

## 6. Seed Data

`backend/seed.js` seeds idempotently.

It creates or updates:

1. Admin account:
   - `admin@lahoribites.pk`
   - `admin123`
2. Approved customer:
   - `ayesha@lahoribites.pk`
   - `customer123`
   - Khata `#KH-1042`
   - Balance `Rs. 1,000`
   - Mess member: true
3. Two pending customers:
   - Usman Farooq
   - Hira Mansoor
4. Counter setup:
   - Khata counter starts so next generated number is `KH-1043`.
   - Order numbers start from `ORD-1001`.
5. Sample Lahori Bites menu items if the menu collection is empty:
   - Chicken Karahi
   - Mutton Karahi
   - Biryani
   - Daal Chawal
   - Chicken Curry
   - Naan
   - Lassi
   - Gulab Jamun

---

## 7. Backend Models

### User

File: `backend/src/models/User.js`

Fields:

```text
name
email
phone
passwordHash
role: 'admin' | 'customer'
status: 'pending' | 'approved' | 'rejected'
khataActive
messMember
khataNumber: unique sparse string, e.g. KH-1042
balance: Number, default 0
timestamps
```

Methods:

```text
comparePassword(password)
hashPassword(password)
toSafeObject()
```

`toSafeObject()` returns only safe customer/admin profile data and never returns financial/admin-only fields such as cost price, gross profit, net profit, or margins.

### KhataAccount

File: `backend/src/models/KhataAccount.js`

Fields:

```text
userId
khataId
initialDeposit
currentBalance
totalSpent
totalTopUps
timestamps
```

### KhataTransaction

File: `backend/src/models/KhataTransaction.js`

Fields:

```text
customerId: ref User
type: 'credit' | 'debit'
amount: Number > 0
balanceAfter
note
createdBy: ref User
timestamps
```

### Counter

File: `backend/src/models/Counter.js`

Helpers:

```text
nextKhataNumber()
nextOrderNumber(session)
```

### MenuItem

File: `backend/src/models/MenuItem.js`

Fields:

```text
name
category
pricePKR
description
available
dailyAvailable
isMessItem
timestamps
```

### Order

File: `backend/src/models/Order.js`

Fields:

```text
orderNumber
customerId: ref User
orderType: 'dine-in' | 'takeaway' | 'mess'
paymentMethod: 'cash' | 'card' | 'khata'
items:
  - menuItemId
  - name
  - quantity
  - unitPricePKR
  - lineTotalPKR
subtotalPKR
status: 'pending' | 'preparing' | 'completed' | 'cancelled'
khataTransactionId: ref KhataTransaction
createdBy: ref User
timestamps
```

Prices are computed server-side from the current `MenuItem.pricePKR`; client-sent prices are ignored.

---

## 8. Backend API Routes

### Health

```http
GET /api/health
```

### Auth

File: `backend/src/routes/auth.js`

```http
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
```

Register behavior:

- Creates customer with `status: 'pending'`.
- Returns:

```json
{
  "message": "Your account is waiting for admin approval."
}
```

Login behavior:

- Supports admin and customer login.
- Blocks pending customers with:

```json
{
  "message": "Your account is waiting for admin approval."
}
```

- Blocks rejected customers with an appropriate message.
- Returns JWT token and safe user object.

### Admin customers and khata

File: `backend/src/routes/admin.js`

All routes below require:

- valid JWT
- `role: 'admin'`

```http
GET   /api/admin/customers?status=&search=
PATCH /api/admin/customers/:id/status
GET   /api/admin/customers/:id/khata
POST  /api/admin/customers/:id/khata
```

`PATCH /status`:

- approves, rejects, or resets to pending
- auto-assigns `khataNumber` on approval if missing
- syncs `KhataAccount`

`POST /khata`:

- body: `type`, `amount`, `note`
- type: `credit` or `debit`
- atomic balance update
- logs `KhataTransaction` with `balanceAfter`
- prevents debit larger than balance

### Customer khata

File: `backend/src/routes/khata.js`

```http
GET /api/khata/me
```

Returns customer khata info and recent transactions.

### Menu

File: `backend/src/routes/menu.js`

```http
GET    /api/menu?available=&category=&search=
POST   /api/menu
PATCH  /api/menu/:id
DELETE /api/menu/:id
```

- `GET /api/menu` is public.
- Mutating menu routes require admin JWT.

### Orders

File: `backend/src/routes/orders.js`

```http
POST  /api/orders
GET   /api/orders
PATCH /api/orders/:id/status
GET   /api/orders/my
```

Rules:

- `POST /api/orders` requires auth and computes prices server-side.
- If `paymentMethod === 'khata'`:
  - customer must be approved
  - customer must have a khata number
  - balance must be sufficient
  - atomic Mongo transaction:
    - debits user balance
    - updates `KhataAccount`
    - creates debit `KhataTransaction`
    - creates order with `khataTransactionId`
- `GET /api/orders` is admin-only live orders list.
- `PATCH /api/orders/:id/status` is admin-only.
- If a khata order is cancelled:
  - balance is restored atomically
  - `totalSpent` is reversed
  - reversal credit transaction is logged
- `GET /api/orders/my` returns customer order history with khata receipt data.

---

## 9. Frontend Routes and Pages

### Auth routes

```text
/admin/login  → AdminLogin
/login        → CustomerLogin
/register     → CustomerRegister
```

### Admin routes

All `/admin/*` routes are protected and require an authenticated admin.

```text
/admin/dashboard     → AdminDashboard
/admin/customers     → AdminCustomers
/admin/registrations → AdminCustomers defaultFilter="pending"
/admin/khata         → AdminCustomers defaultFilter="approved"
/admin/menu          → AdminMenu mode="menu"
/admin/availability  → AdminMenu mode="availability"
/admin/billing       → AdminPOS
```

Remaining planned modules still use placeholders:

```text
/admin/qr
/admin/mess
/admin/easypaisa
/admin/sales
/admin/expenses
/admin/inventory
/admin/settings
```

### Customer routes

All `/customer/*` routes are protected and require an approved authenticated customer.

```text
/customer/home  → CustomerHome
/customer/menu  → CustomerMenu
/customer/khata → CustomerKhata
/customer/bills → CustomerOrders
```

Remaining planned modules still use placeholders:

```text
/customer/qr
/customer/mess
/customer/profile
```

---

## 10. Frontend Features Completed

### Reusable UI components

```text
Button
Input
Card
StatusBadge
KPIStatCard
Modal
Drawer
LoadingState
EmptyState
LogoMark
PlaceholderPage
```

### Admin layout

- Fixed dark `#141414` sidebar
- Lahori Bites branding
- All planned module links
- Top bar with date and profile
- Logout button

### Customer layout

- Dark `#141414` topbar
- Lahori Bites logo
- Desktop links
- Mobile bottom navigation
- Live khata balance badge
- Logout

### Admin pages

#### Customers & Approvals

- Search by name, email, phone, or khata number
- Filter by all / pending / approved / rejected
- Status badges
- Approve / Reject buttons
- Khata number display
- Balance display
- Ledger trigger

#### Khata Ledger Modal

- Customer summary
- Current balance
- Recent transaction table
- Manual credit / debit entry
- Required note
- Live refresh after transaction

#### Menu Management

- Create, edit, delete menu items
- Search and category filter
- Price, category, description
- Availability toggles:
  - available
  - dailyAvailable
  - isMessItem

#### Daily Availability

- Uses `AdminMenu` in `availability` mode
- Shows currently available items
- Toggles daily availability and mess item status

#### Billing / POS

- Menu grid
- Cart with quantity controls
- Order type:
  - dine-in
  - takeaway
  - mess
- Payment method:
  - cash
  - card
  - khata
- Approved customer picker for khata
- Live orders queue
- Status transitions:
  - pending → preparing → completed
  - cancel order
- Receipt modal with khata balance info

### Customer pages

#### Customer Home

- Welcome card
- Khata balance section
- Account status
- Mess membership
- Khata spend summary
- My Khata read-only section
- Recent khata transactions

#### Customer Menu

- Available menu items
- Category filter
- Search
- Cart
- Place cash/card customer order
- Order receipt modal

#### My Khata

- Read-only khata number
- Balance
- Status
- Recent transactions
- Refresh

#### My Orders / Bills

- Customer order history
- Order status
- Payment method
- Receipt modal
- Khata-billed orders section
- Khata balance after receipt

---

## 11. Security Rules Implemented

- JWT auth middleware: `requireAuth`
- Role middleware: `requireRole('admin')`
- Customer routes reject unapproved users.
- Admin-only routes reject customers with clean JSON errors.
- Customer-facing APIs never return:
  - cost price
  - gross profit
  - net profit
  - profit margins
- Customer safe object includes only profile, status, khata number, and balance where allowed.
- Khata balance mutations use Mongo transactions.
- Order pricing is always recalculated server-side.

---

## 12. Verification Already Done

The following smoke tests were run successfully:

```text
PUBLIC_MENU_COUNT=8
MENU_CATEGORY_MESS=2
MENU_SEARCH_KARAHI=2
ADMIN_LOGIN=admin
CUSTOMER_LOGIN=customer
KHATA=KH-1042
APPROVED_CUSTOMERS=1
MENU_CRUD_CREATE/UPDATE/DELETE=ok
CASH_ORDER=ORD-1001 SUBTOTAL=60 EXPECTED=60
CASH_STATUS=preparing->completed
KHATA_DEBIT before=1000 after=940 expected=940
KHATA_REVERSAL restored=1000 expected=1000
MY_ORDERS/ALL_ORDERS=ok
AUTHZ_OK=customer blocked from admin route
VALIDATION_OK=zero qty rejected
VITE_PROXY_HEALTH=ok
VITE_PROXY_LOGIN=admin
FRONTEND_BUILD=passed
```

Frontend dev server and backend were both reachable:

```text
Backend:  http://localhost:5000
Frontend: http://localhost:5173
```

---

## 13. Fixes Made During Verification

1. `GET /api/menu` was changed to public to match the requirement.
2. Khata order receipts now return populated transaction balance data.
3. Admin status update issue was fixed:
   - cause: conflicting `$setOnInsert` and `$set` on `currentBalance`
   - fixed in `backend/src/controllers/khataController.js`
4. Backend `.env` loading was made path-safe relative to backend files.
5. Vite proxy issue was verified working through `/api/health`.

---

## 14. Troubleshooting

### `ECONNREFUSED` from Vite proxy

Meaning: frontend is running but backend is not running on port 5000.

Fix:

```powershell
cd ".\backend"
npm run dev
```

### `EADDRINUSE :5000`

Meaning: another backend process is already on port 5000.

Check:

```powershell
Get-NetTCPConnection -LocalPort 5000
```

Stop the existing process or use the already-running backend.

### Login returns 500

Check:

- `backend/.env` exists
- `MONGO_URI` is valid
- `JWT_SECRET` exists
- MongoDB is reachable
- backend was restarted after changing `.env`

### Customer login says waiting for approval

Expected for:

```text
usman.farooq@example.com
hira.mansoor@example.com
```

Approve them from:

```text
/admin/registrations
```

### Menu changes not visible

Refresh `/admin/menu` or `/customer/menu`.

---

## 15. Current Phase Status

### Phase 1 – Setup, Database, Auth & Core Design System

Completed.

### Phase 2 – Customer & Khata Management

Completed.

### Phase 3 – Menu & POS / Orders

Completed.

### Phase 4 and onward

Not implemented yet. These modules remain as clean placeholders in navigation:

```text
QR Transactions
Mess Management
Easypaisa Payments
Sales & Profit
Expenses
Inventory
Settings
Customer QR Scanner
Customer Mess
Customer Profile
```

---

## 16. Quick Testing Flow

1. Start backend and frontend.
2. Login as admin:

```text
/admin/login
admin@lahoribites.pk / admin123
```

3. Go to:

```text
/admin/customers
/admin/registrations
/admin/khata
/admin/menu
/admin/availability
/admin/billing
```

4. Approve a pending customer if needed.
5. Open khata ledger and add a small credit/debit.
6. Add/edit a menu item.
7. Toggle daily availability.
8. In POS:
   - add menu items to cart
   - place cash order
   - update status to preparing/completed
   - place khata order for Ayesha
   - cancel khata order and verify balance restoration
9. Login as customer:

```text
/login
ayesha@lahoribites.pk / customer123
```

10. Check:

```text
/customer/home
/customer/menu
/customer/khata
/customer/bills
```

---

End of saved documentation.
