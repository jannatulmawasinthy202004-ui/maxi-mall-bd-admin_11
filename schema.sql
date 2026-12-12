-- Compatible with the products table shown in the Cloudflare D1 screenshot.
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  image TEXT NOT NULL,
  price INTEGER NOT NULL,
  details TEXT NOT NULL DEFAULT ''
);
