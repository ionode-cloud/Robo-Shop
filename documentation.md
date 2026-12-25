# 🤖 Robo Shop — Project Documentation

> A full-stack e-commerce web application for robots and robotic products, built with a React frontend and a Node.js/Express/MongoDB backend.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [Frontend Documentation](#4-frontend-documentation)
   - [Entry Points](#41-entry-points)
   - [Routing](#42-routing)
   - [Pages](#43-pages)
   - [Components](#44-components)
   - [State Management (Redux)](#45-state-management-redux)
5. [Backend Documentation](#5-backend-documentation)
   - [Server Entry Point](#51-server-entry-point)
   - [Database Configuration](#52-database-configuration)
   - [Models (Database Schemas)](#53-models-database-schemas)
   - [Routes & API Endpoints](#54-routes--api-endpoints)
   - [Controllers](#55-controllers)
   - [Middleware](#56-middleware)
6. [Environment Variables](#6-environment-variables)
7. [How to Run the Project](#7-how-to-run-the-project)

---

## 1. Project Overview

**Robo Shop** is a themed e-commerce platform that sells robots and robotic accessories. It features:

- A **customer-facing storefront** with product browsing, cart, wishlist, and order placement.
- An **admin panel** to manage products, orders, users, and admin accounts.
- **JWT-based authentication** for both regular users and admin users.
- A **RESTful API** backend with full CRUD capabilities.

---

## 2. Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React 19** | UI library for building interactive interfaces |
| **Vite** | Lightning-fast development build tool |
| **React Router DOM v6** | Client-side page routing |
| **Redux Toolkit** | Global state management (cart, wishlist) |
| **Axios** | HTTP client for making API requests |
| **Framer Motion** | Animations and transitions |
| **Swiper** | Touch-friendly product carousels/sliders |
| **React Icons** | Icon library |
| **Tailwind CSS** | Utility-first CSS framework for styling |

### Backend

| Technology | Purpose |
|---|---|
| **Node.js** | JavaScript runtime environment |
| **Express.js v4** | Web framework for building the REST API |
| **MongoDB** | NoSQL database for storing all data |
| **Mongoose** | ODM (Object Document Mapper) for MongoDB |
| **JSON Web Token (JWT)** | Stateless authentication tokens |
| **bcryptjs** | Password hashing for secure storage |
| **dotenv** | Loading environment variables from `.env` |
| **cors** | Allowing frontend origins to access the API |
| **morgan** | HTTP request logger for development |
| **nodemon** | Auto-restarts server on file changes (dev only) |

---

## 3. Project Structure

```
Robo Shop Final/
├── frontend/               ← React + Vite application
│   ├── public/             ← Static assets served as-is
│   ├── src/
│   │   ├── assets/         ← Images and local media files
│   │   ├── components/
│   │   │   ├── admin/      ← Admin-specific layout components
│   │   │   ├── layout/     ← Site-wide Header and Footer
│   │   │   └── ui/         ← Reusable UI components
│   │   ├── data/           ← Local/static data files
│   │   ├── pages/
│   │   │   ├── admin/      ← Admin panel pages
│   │   │   └── *.jsx       ← Public store pages
│   │   ├── store/          ← Redux state management slices
│   │   ├── App.jsx         ← Root component and all route definitions
│   │   ├── main.jsx        ← App entry point (mounts React)
│   │   ├── index.css       ← Global base styles
│   │   └── App.css         ← Component-level styles
│   ├── index.html          ← HTML shell
│   ├── vite.config.js      ← Vite configuration
│   ├── tailwind.config.js  ← Tailwind CSS configuration
│   └── package.json        ← Frontend dependencies & scripts
│
└── backend/                ← Node.js + Express REST API
    ├── config/
    │   └── db.js           ← MongoDB connection logic
    ├── controllers/        ← Business logic for each resource
    │   ├── authController.js
    │   ├── productController.js
    │   ├── orderController.js
    │   └── userController.js
    ├── middleware/         ← Express middleware functions
    │   ├── authMiddleware.js
    │   └── adminMiddleware.js
    ├── models/             ← Mongoose database schemas
    │   ├── User.js
    │   ├── Product.js
    │   └── Order.js
    ├── routes/             ← Express route definitions
    │   ├── authRoutes.js
    │   ├── productRoutes.js
    │   ├── orderRoutes.js
    │   └── adminRoutes.js
    ├── seed.js             ← Script to populate the database with sample data
    ├── server.js           ← Main Express server entry point
    └── package.json        ← Backend dependencies & scripts
```

---

## 4. Frontend Documentation

### 4.1 Entry Points

| File | Role |
|---|---|
| `index.html` | The single HTML page that loads the React app |
| `src/main.jsx` | Mounts `<App />` into the `#root` div in `index.html` |
| `src/App.jsx` | Defines all routes, layouts, and top-level state |
| `src/index.css` | Global CSS styles and Tailwind base imports |

### 4.2 Routing

All application routes are defined in `src/App.jsx` using **React Router DOM v6**. There are two distinct layout shells:

#### Store Layout (StoreLayout)
Wraps all public-facing pages. Includes the `Header` and `Footer` components.

| Route | Page Component | Description |
|---|---|---|
| `/` | `Home` | Landing page with hero section, featured products |
| `/about` | `About` | About the Robo Shop brand |
| `/products` | `Products` | Full product listing with filters |
| `/products/:id` | `ProductDetail` | Individual product detail page |
| `/wishlist` | `Wishlist` | User's saved wishlist items |
| `/cart` | `Cart` | Shopping cart and checkout |
| `/contact` | `Contact` | Contact form and info |
| `/login` | `Home` | Redirects to home and auto-opens login modal |
| `/register` | `Home` | Redirects to home and auto-opens register modal |

#### Admin Layout (AdminLayout)
Wraps all admin pages. Includes the `AdminSidebar`. All admin routes are **protected** — unauthenticated users are redirected to `/admin/login`.

| Route | Page Component | Description |
|---|---|---|
| `/admin/login` | Auto-opens AuthModal | Admin login (uses shared auth modal) |
| `/admin/dashboard` | `AdminDashboard` | Stats overview (users, products, orders, revenue) |
| `/admin/products` | `AdminProducts` | CRUD management for products |
| `/admin/orders` | `AdminOrders` | View and update order statuses |
| `/admin/users` | `AdminUsers` | View and toggle user accounts |
| `/admin/credentials` | `AdminCredentials` | Create, edit, delete admin accounts |

**Admin Session Handling:**
Admin authentication is stored in `localStorage` (`admin_token`, `admin_user`). An Axios interceptor automatically clears expired tokens on a `401 Unauthorized` response and syncs state across browser tabs via the `storage` and `adminLogin` window events.

### 4.3 Pages

#### Public Store Pages (src/pages/)

| File | Description |
|---|---|
| `Home.jsx` | Hero banner, featured products, promotional sections, countdown timer |
| `Products.jsx` | Product grid with search/filter. Fetches data from the backend API |
| `ProductDetail.jsx` | Image gallery, product specs, add to cart/wishlist, related products |
| `Cart.jsx` | Cart item list, quantity control, order summary, checkout form with address and payment method |
| `Wishlist.jsx` | Displays products saved to the user's wishlist |
| `About.jsx` | Brand story, team, and mission information |
| `Contact.jsx` | Contact form and business information |

#### Admin Pages (src/pages/admin/)

| File | Description |
|---|---|
| `AdminLogin.jsx` | Admin-specific login form component |
| `AdminDashboard.jsx` | Displays key metrics: total revenue, orders, users, products |
| `AdminProducts.jsx` | Table of all products with add/edit/delete modal functionality |
| `AdminOrders.jsx` | Table of all orders with status update capability |
| `AdminUsers.jsx` | Table of all registered users with activate/deactivate toggle |
| `AdminCredentials.jsx` | Manage admin accounts (create, edit, delete other admins) |

### 4.4 Components

#### Layout Components (src/components/layout/)

| File | Description |
|---|---|
| `Header.jsx` | Top navigation bar with logo, nav links, search, cart icon, wishlist icon, and user auth button. Responsive (mobile hamburger menu). |
| `Footer.jsx` | Site footer with brand info, navigation links, newsletter signup, and social media icons. |

#### Admin Layout Components (src/components/admin/)

| File | Description |
|---|---|
| `AdminSidebar.jsx` | Left-side navigation for the admin panel. Links to Dashboard, Products, Orders, Users, and Credentials. |
| `AdminHeader.jsx` | Top bar within the admin panel showing the current admin's info. |

#### Reusable UI Components (src/components/ui/)

| File | Description |
|---|---|
| `AuthModal.jsx` | A modal dialog with tabs for Login and Register. Used by both regular users and admins. Handles form submission, validation, and API calls. |
| `ProductCard.jsx` | A reusable card to display a product with image, name, price, rating, and add-to-cart/wishlist buttons. |
| `BlogCard.jsx` | A card component for displaying blog/article preview entries. |
| `CountdownTimer.jsx` | A live countdown timer for time-limited deals and promotions. |

### 4.5 State Management (Redux)

Global state is managed using **Redux Toolkit**. The store is configured in `src/store/index.js`.

#### cartSlice.js — Cart State

Manages the shopping cart stored in Redux state.

| Action | Description |
|---|---|
| `addToCart(product)` | Adds a product to the cart or increases its quantity |
| `removeFromCart(productId)` | Removes a specific item from the cart |
| `updateQuantity({ id, qty })` | Updates the quantity of a specific cart item |
| `clearCart()` | Empties the entire cart |

#### wishlistSlice.js — Wishlist State

Manages the wishlist stored in Redux state.

| Action | Description |
|---|---|
| `addToWishlist(product)` | Adds a product to the wishlist |
| `removeFromWishlist(productId)` | Removes a product from the wishlist |
| `toggleWishlist(product)` | Toggles a product in/out of the wishlist |

---

## 5. Backend Documentation

### 5.1 Server Entry Point

**File:** `backend/server.js`

This is where the Express application is created, configured, and started.

**Responsibilities:**
1. Loads environment variables via `dotenv`.
2. Connects to MongoDB using `connectDB()`.
3. Applies global middleware: `cors`, `express.json()`, `morgan` (dev only).
4. Registers all API route groups under `/api/*` prefixes.
5. Provides a health check endpoint at `GET /api/health`.
6. Handles 404 (Not Found) and global errors.
7. Starts listening on the port defined in `.env`.

**CORS Configuration:**
The server is configured to only accept requests from:
- `FRONTEND_URL` (default: `http://localhost:5173`)
- `ADMIN_URL` (default: `http://localhost:5174`)

### 5.2 Database Configuration

**File:** `backend/config/db.js`

Establishes the connection to MongoDB using Mongoose. Called once at server startup.

### 5.3 Models (Database Schemas)

#### User.js — User Schema

Represents a registered customer or admin user.

| Field | Type | Description |
|---|---|---|
| `fullName` | String | Required. User's full name. |
| `email` | String | Required, unique. Used for login. |
| `mobile` | String | Optional phone number. |
| `password` | String | Required. Hashed with bcryptjs (min 6 chars). Not returned in queries by default. |
| `role` | String | `'user'` or `'admin'`. Defaults to `'user'`. |
| `avatar` | String | URL of the user's avatar image. |
| `isActive` | Boolean | Whether the account is active. Defaults to `true`. |
| `plainPassword` | String | Stored for admin credential management purposes. |
| `wishlist` | [ObjectId] | Array of references to `Product` documents. |
| `createdAt` / `updatedAt` | Date | Auto-managed timestamps. |

**Hooks & Methods:**
- **pre('save') hook:** Automatically hashes the `password` field using bcryptjs before saving to the database.
- **comparePassword(candidatePassword):** Instance method to verify a login password against the stored hash.

---

#### Product.js — Product Schema

Represents a product listed in the shop.

| Field | Type | Description |
|---|---|---|
| `name` | String | Required. Product name. |
| `category` | String | Required. Product category. |
| `price` | Number | Required. Current selling price. |
| `oldPrice` | Number | Original price (for showing discounts). |
| `discount` | Number | Discount percentage. |
| `rating` | Number | Average rating (0–5). |
| `reviews` | Number | Total number of reviews. |
| `image` | String | URL of the primary product image. |
| `gallery` | [String] | Array of additional image URLs. |
| `badge` | String | Short label (e.g., "New", "Hot"). |
| `badgeColor` | String | `'red'`, `'blue'`, or `'green'`. |
| `stock` | String | `'In Stock'`, `'Out of Stock'`, or `'Limited'`. |
| `stockQty` | Number | Number of units available. |
| `description` | String | Full product description. |
| `specs` | Map | Key-value pairs for technical specifications. |
| `tags` | [String] | Array of searchable tags. |
| `isNew` | Boolean | Marks a product as newly added. |
| `isFeatured` | Boolean | Marks a product for the featured section. |
| `isActive` | Boolean | Whether the product is listed/visible. |
| `createdAt` / `updatedAt` | Date | Auto-managed timestamps. |

**Indexes:**
- A full-text search index is applied on `name`, `category`, and `description` to support search queries.

---

#### Order.js — Order Schema

Represents a customer's placed order.

| Field | Type | Description |
|---|---|---|
| `user` | ObjectId | Reference to the `User` who placed the order. |
| `items` | [OrderItem] | Array of ordered items (product ref, name, image, price, quantity). |
| `shippingAddress` | Address | Embedded sub-document with delivery details. |
| `paymentMethod` | String | `'COD'`, `'UPI'`, `'Card'`, or `'NetBanking'`. |
| `paymentStatus` | String | `'Pending'`, `'Paid'`, `'Failed'`, or `'Refunded'`. |
| `orderStatus` | String | `'Placed'` → `'Confirmed'` → `'Processing'` → `'Shipped'` → `'Delivered'` / `'Cancelled'`. |
| `subtotal` | Number | Sum of items before shipping. |
| `shippingCharge` | Number | Delivery fee. |
| `totalAmount` | Number | Final amount charged. |
| `notes` | String | Optional order notes. |
| `trackingNumber` | String | Shipping tracking ID. |
| `createdAt` / `updatedAt` | Date | Auto-managed timestamps. |

### 5.4 Routes & API Endpoints

All routes are prefixed with `/api`.

---

#### Auth Routes — /api/auth
**File:** `backend/routes/authRoutes.js`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | None | Register a new user account |
| `POST` | `/api/auth/login` | None | Log in as a regular user, returns JWT token |
| `POST` | `/api/auth/admin/login` | None | Log in as an admin user, returns JWT token |
| `GET` | `/api/auth/me` | User | Get the currently authenticated user's profile |

---

#### Product Routes — /api/products
**File:** `backend/routes/productRoutes.js`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/products` | None | Get all products (supports filtering, search, pagination) |
| `GET` | `/api/products/categories` | None | Get a list of all distinct product categories |
| `GET` | `/api/products/:id` | None | Get a single product by its ID |
| `POST` | `/api/products` | Admin | Create a new product |
| `PUT` | `/api/products/:id` | Admin | Update an existing product by ID |
| `DELETE` | `/api/products/:id` | Admin | Delete a product by ID |

---

#### Order Routes — /api/orders
**File:** `backend/routes/orderRoutes.js`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/orders` | User | Place a new order |
| `GET` | `/api/orders/mine` | User | Get all orders placed by the current user |
| `GET` | `/api/orders` | Admin | Get all orders in the system |
| `GET` | `/api/orders/:id` | User | Get details of a specific order |
| `PUT` | `/api/orders/:id/status` | Admin | Update the status of an order |

---

#### Admin Routes — /api/admin
**File:** `backend/routes/adminRoutes.js`

> All routes under `/api/admin` require both a valid JWT token AND admin role.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/stats` | Get dashboard statistics (user count, order count, revenue, etc.) |
| `GET` | `/api/admin/users` | Get a list of all registered users |
| `GET` | `/api/admin/users/:id` | Get details of a specific user |
| `PATCH` | `/api/admin/users/:id/toggle` | Activate or deactivate a user account |
| `GET` | `/api/admin/credentials` | Get all admin accounts |
| `POST` | `/api/admin/credentials` | Create a new admin account |
| `PUT` | `/api/admin/credentials/:id` | Update an existing admin account |
| `DELETE` | `/api/admin/credentials/:id` | Delete an admin account |

---

#### Health Check

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns API status and current environment |

### 5.5 Controllers

Controllers hold the **business logic** for each route. They receive the HTTP request, interact with the database via Mongoose models, and send back a response.

| File | Handles |
|---|---|
| `authController.js` | `register`, `login`, `adminLogin`, `getMe` |
| `productController.js` | `getProducts`, `getProduct`, `getCategories`, `createProduct`, `updateProduct`, `deleteProduct` |
| `orderController.js` | `createOrder`, `getMyOrders`, `getAllOrders`, `getOrder`, `updateOrderStatus` |
| `userController.js` | `getAllUsers`, `getUser`, `toggleUser`, `getDashboardStats`, `getAllAdmins`, `createAdmin`, `updateAdmin`, `deleteAdmin` |

### 5.6 Middleware

Middleware functions run between the route definition and the controller, adding authentication checks.

#### authMiddleware.js — protect

- Reads the `Authorization: Bearer <token>` header.
- Verifies the JWT token using the `JWT_SECRET` environment variable.
- Attaches the decoded user object to `req.user`.
- If the token is missing or invalid, returns a `401 Unauthorized` response.

#### adminMiddleware.js — adminOnly

- Runs **after** `protect`.
- Checks that `req.user.role === 'admin'`.
- If the user is not an admin, returns a `403 Forbidden` response.

---

## 6. Environment Variables

The backend requires a `.env` file in the `backend/` directory.

| Variable | Description | Example |
|---|---|---|
| `PORT` | The port the server listens on | `5000` |
| `NODE_ENV` | Runtime environment | `development` or `production` |
| `MONGO_URI` | Full MongoDB connection string | `mongodb+srv://user:pass@cluster.mongodb.net/roboshop` |
| `JWT_SECRET` | Secret key for signing JWT tokens | `a_very_long_random_secret_string` |
| `JWT_EXPIRE` | Token expiry duration | `7d` |
| `FRONTEND_URL` | Allowed origin for the customer store | `http://localhost:5173` |
| `ADMIN_URL` | Allowed origin for the admin panel | `http://localhost:5174` |

> WARNING: Never commit your `.env` file to version control. It is listed in `.gitignore`.

---

## 7. How to Run the Project

### Prerequisites

- Node.js v18 or later
- npm v9 or later
- A MongoDB database (local or MongoDB Atlas)

---

### Step 1 — Backend Setup

```bash
# Navigate to the backend directory
cd backend

# Install dependencies
npm install

# Create your .env file and fill in the required values
# (see Environment Variables section above)

# (Optional) Seed the database with sample products
node seed.js

# Start the development server (auto-restarts on changes)
npm run dev

# OR start in production mode
npm start
```

The API will be available at http://localhost:PORT (e.g., http://localhost:5000).

---

### Step 2 — Frontend Setup

```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

The store will be available at http://localhost:5173.

---

### Step 3 — Build for Production

```bash
# Inside the frontend directory
npm run build
```

This generates an optimized production build in the `frontend/dist/` folder, ready for deployment.

---

### Quick Reference: Default URLs

| Service | URL |
|---|---|
| Frontend Store | http://localhost:5173 |
| Backend API | http://localhost:5000/api |
| API Health Check | http://localhost:5000/api/health |
| Admin Panel | http://localhost:5173/admin |

FRONTEND_URL=https://componentsdukan.com
VITE_API_URL=http://localhost:5226/api![alt text](image.png)