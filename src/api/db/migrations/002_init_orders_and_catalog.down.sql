-- Migration 002 (DOWN): lùi đúng 10 bảng của UC-09, thứ tự ngược khóa ngoại.
-- Không chạm 6 bảng nền của migration 001 (branches, roles, users, user_branch_roles,
-- user_sessions, audit_logs) và không chạm bảng điều khiển schema_migrations.

DROP TABLE IF EXISTS customer_loyalty_ledgers;
DROP TABLE IF EXISTS order_payments;
DROP TABLE IF EXISTS batch_allocations;
DROP TABLE IF EXISTS order_status_histories;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS production_batches;
DROP TABLE IF EXISTS product_combos;
DROP TABLE IF EXISTS products;

-- Extension pg_trgm dùng chung với các đọc gợi ý khách hàng; chỉ gỡ khi không còn
-- đối tượng nào phụ thuộc để tránh làm hỏng lần `up` kế tiếp.
DROP EXTENSION IF EXISTS pg_trgm;
