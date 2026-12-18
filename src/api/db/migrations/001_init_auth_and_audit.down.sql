-- Migration 001 (DOWN): Hoàn tác 6 bảng của UC-01 & UC-34 theo đúng thứ tự ngược khóa ngoại.

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS user_branch_roles;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS branches;
