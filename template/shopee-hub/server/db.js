const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'data.sqlite'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS shops (
  shop_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  region TEXT DEFAULT 'VN',
  is_mall INTEGER DEFAULT 0,
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at INTEGER,
  last_sync_at INTEGER
);

CREATE TABLE IF NOT EXISTS orders (
  order_sn TEXT PRIMARY KEY,
  shop_id INTEGER NOT NULL,
  status TEXT NOT NULL,               -- UNPAID | READY_TO_SHIP | PROCESSED | SHIPPED | COMPLETED | CANCELLED | TO_RETURN
  total_amount INTEGER NOT NULL,      -- VND
  buyer_username TEXT,
  payment_method TEXT,
  shipping_carrier TEXT,
  item_count INTEGER DEFAULT 1,
  create_time INTEGER NOT NULL,       -- epoch seconds
  update_time INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_shop_time ON orders(shop_id, create_time);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_sn TEXT NOT NULL,
  item_id INTEGER,
  item_name TEXT,
  model_name TEXT,
  qty INTEGER DEFAULT 1,
  price INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_sn);

CREATE TABLE IF NOT EXISTS products (
  item_id INTEGER PRIMARY KEY,
  shop_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  sku TEXT,
  category TEXT,
  price INTEGER DEFAULT 0,
  stock INTEGER DEFAULT 0,
  sold INTEGER DEFAULT 0,
  rating REAL DEFAULT 0,
  views INTEGER DEFAULT 0,
  status TEXT DEFAULT 'NORMAL'        -- NORMAL | BANNED | UNLIST
);

CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT NOT NULL,                 -- YYYY-MM-DD
  shop_id INTEGER NOT NULL,
  revenue INTEGER DEFAULT 0,
  orders INTEGER DEFAULT 0,
  visits INTEGER DEFAULT 0,
  buyers INTEGER DEFAULT 0,
  PRIMARY KEY (date, shop_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  order_sn TEXT,
  buyer TEXT,
  item_name TEXT,
  rating INTEGER NOT NULL,
  comment TEXT,
  reply TEXT,
  create_time INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  type TEXT NOT NULL,                 -- SEARCH_ADS | DISCOVERY_ADS | VOUCHER | BUNDLE
  name TEXT NOT NULL,
  status TEXT DEFAULT 'ONGOING',      -- ONGOING | PAUSED | ENDED | SCHEDULED
  budget INTEGER DEFAULT 0,
  spend INTEGER DEFAULT 0,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  orders INTEGER DEFAULT 0,
  gmv INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS lives (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  start_time INTEGER NOT NULL,
  duration_min INTEGER DEFAULT 0,
  viewers INTEGER DEFAULT 0,
  peak_ccu INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  orders INTEGER DEFAULT 0,
  gmv INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS flash_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  start_time INTEGER NOT NULL,
  end_time INTEGER NOT NULL,
  status TEXT DEFAULT 'UPCOMING',     -- ONGOING | UPCOMING | ENDED
  item_count INTEGER DEFAULT 0,
  orders INTEGER DEFAULT 0,
  gmv INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id INTEGER NOT NULL,
  type TEXT NOT NULL,                 -- ESCROW | WITHDRAWAL | ADS_CHARGE | ADJUSTMENT
  description TEXT,
  amount INTEGER NOT NULL,            -- + vào ví, - ra ví
  status TEXT DEFAULT 'COMPLETED',
  create_time INTEGER NOT NULL
);
`);

module.exports = db;
