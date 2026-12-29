# Amee Extrusion

React and Express TypeScript workspaces for an extrusion order portal. MongoDB stores users, roles, customers, products, inventory, work orders, and login sessions.

The frontend keeps screen modules in `frontend/src/pages` and shared UI in `frontend/src/components`. Protected pages share `AppLayout`, which composes `Header`, `Sidebar`, and centered `MainContent` around a route outlet.

## Start locally

1. Run MongoDB locally, or set `MONGODB_URI` in `backend/.env` to your database.
2. From the repository root, run:

```powershell
npm.cmd install
npm.cmd run dev
```

Open <http://localhost:5173>. The API runs at <http://localhost:4000>. The first registered account becomes the protected Administrator. Later registrations receive the basic User role; an administrator can add users and assign roles from the app.

When hosting the built frontend, configure the web server to return `frontend/dist/index.html` for frontend routes such as `/in-house/work-orders` so direct links load correctly.

## Work order flow

1. Add a customer in **Customers** and an **In House** tube product in **Product Master**.
2. Add a **Work Order** under **In House** with that customer, product, order number, and ordered tube count in nos. Its open quantity appears under **Pending work orders** in In House inventory.
3. Open **In House → Production Stages** to record slug purchases and slug use in kg. Select **Update stages** for the order. Record tubes produced at **Extrusion** in nos, then record each completed transfer to **Annealing**, **Lacquering**, **Printing**, and **Latexing**. Dispatch is allowed only from Latexing. The order closes when all ordered tubes are dispatched.

**Work Orders** handles creating and editing customer orders. Its Details dialog links to the matching order in **Production Stages**, where stage balances, daily updates, and activity history are managed.

Each stage card shows tubes currently waiting at that stage, not a cumulative production total. A transfer subtracts from the previous stage and adds to the next. The overview shows stage totals across visible orders and the latest updates with the user and time; these views refresh every 30 seconds. The order's activity history retains every update. Older production entries are treated as finished tubes so existing order balances remain valid.

To let staff enter daily stock updates, give their role **Work Orders: View and All** plus **In House: View, All, and Update** in Roles & permissions. They can then record activity on every visible work order and update In House inventory quantities. Grant **Work Orders: Update** only to staff who should also edit order details. The Administrator role can see and update all orders.

The portal does not estimate tubes from kg yet. Record actual kg and nos for now; a kg-to-nos conversion can be added when the yield per kg is known. Pending work orders are demand records and do not add stock to the existing inventory quantity field.

Local `.env` files exist in both apps and are ignored by Git. Use `.env.example` in each app when setting up another computer. If you change the backend `PORT`, update `API_PROXY_TARGET` in `frontend/.env` too. For a separately hosted frontend, set `VITE_API_BASE_URL` to the API URL ending in `/api`, and set `WEB_ORIGIN` to the frontend origin.

## Access rules

The menu names and permission columns come from the backend access catalog. Customers, Work Orders, Job Work, In House, Users, and Roles appear according to the signed-in user's permissions. Select a role in Roles to view its permission set, or use Manage permissions to edit it. Each resource has these settings:

| Setting | Meaning |
| --- | --- |
| View | Can list records when Own or All is enabled |
| Own | Scope for viewing, updating, and deleting the user's own account or records they created |
| All | Scope for viewing, updating, and deleting any record |
| Create | Can create records |
| Update | Can update records within the selected scope |
| Delete | Can delete records within the selected scope |

System roles cannot be renamed or deleted, but their permissions can be managed. Administrator must retain user visibility and role management access. Users cannot grant permissions they do not hold; the initial administrator can restore permissions if needed. The initial administrator cannot be deleted or assigned another role. A role cannot be deleted while users still have it.

Sessions use an HTTP-only cookie and expire after seven days. For production, serve the frontend and API over HTTPS and keep the API under the same site so the cookie can be sent. The server checks the request origin for write operations.

## Commands

```powershell
npm.cmd run dev
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test
```

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Register and sign in |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Current account and permissions |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/access/catalog` | Menu and permission column definitions |
| GET, POST | `/api/users` | List or create users |
| PATCH, DELETE | `/api/users/:id` | Update or delete a user |
| GET, POST | `/api/roles` | List or create roles |
| GET | `/api/roles/assignable` | Roles the current user may assign |
| PATCH, DELETE | `/api/roles/:id` | Rename or delete a role |
| GET, PUT | `/api/roles/:id/permissions` | View or replace a role's permission set |
| GET, POST | `/api/customers` | List or create customers |
| PATCH, DELETE | `/api/customers/:id` | Update or delete a customer |
| GET, POST | `/api/work-orders` | List or create work orders |
| PATCH, DELETE | `/api/work-orders/:id` | Update or delete a work order |
| POST | `/api/work-orders/:id/movements` | Record slug kg, tube stage transfers, or dispatch nos |
| GET | `/api/work-orders/pending/in-house` | Open orders in In House inventory |

All management endpoints require login, and the server checks permissions for each operation.
