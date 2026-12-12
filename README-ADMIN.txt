MAXI MALL BD — ADMIN PANEL PACKAGE

This package preserves the existing public site assets and styling, adds /admin, and connects the product catalogue to Cloudflare D1 through a Worker API.

IMPORTANT: The current source ZIP is a static HTML site. The admin backend requires deploying it as a Cloudflare Worker with a D1 binding (not just uploading index.html as static assets).

SETUP
1. In Cloudflare Dashboard, open Workers & Pages and create/select a D1 database. If you already use the D1 database containing the products table shown in your screenshot, use that same database.
2. Update wrangler.toml: Database name and ID are already filled in for your existing database (Maxi_mall_bd). Keep binding = "DB".
3. Run from this folder:
   npx wrangler d1 execute YOUR_D1_DATABASE_NAME --remote --file=./schema.sql
   The CREATE TABLE IF NOT EXISTS statement will preserve the existing products table.
4. Configure secrets (never put passwords in source files):
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SESSION_SECRET
   Use a long random SESSION_SECRET (at least 32 random characters) and a unique strong admin password.
5. Deploy:
   npx wrangler deploy
6. Open https://YOUR-WORKER-DOMAIN/admin and log in with ADMIN_EMAIL and ADMIN_PASSWORD.

PRODUCTS
- The public homepage attempts to load products from /api/products. If the D1 table is empty or API is unavailable, it keeps showing the bundled catalogue.
- Admin can add, edit, and delete D1 products. Product image can be an existing public asset path such as assets/dress-1.jpg or an absolute public image URL.
- Existing rows are not deleted by schema.sql.

SECURITY / LIMITATIONS
- Login is checked server-side. Session cookie is HttpOnly, Secure, SameSite=Strict and expires after 8 hours.
- This first admin version manages the Products table only. Homepage banner/content, categories, orders, and general settings need their own database tables and UI/API before they can be managed from the panel.
- Product create/edit/delete writes directly to D1. Keep backups of the database.
- Before deploying to the live domain, verify the Worker route/custom domain and D1 binding in Cloudflare.
