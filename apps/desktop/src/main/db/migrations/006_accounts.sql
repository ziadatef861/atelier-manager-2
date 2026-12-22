-- Preserve user IDs referenced by business/audit records while allowing multiple workers.
CREATE TABLE users_v2 (
 id INTEGER PRIMARY KEY,
 role TEXT NOT NULL CHECK(role IN ('admin','worker')),
 name TEXT NOT NULL,
 username TEXT UNIQUE COLLATE NOCASE,
 password_hash TEXT NOT NULL DEFAULT '',
 recovery_hash TEXT,
 disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)),
 credential_version INTEGER NOT NULL DEFAULT 1,
 failed_attempts INTEGER NOT NULL DEFAULT 0,
 locked_until TEXT,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO users_v2(id,role,name,username,password_hash,recovery_hash,failed_attempts,locked_until,created_at,updated_at)
 SELECT id,role,name,role,password_hash,recovery_hash,failed_attempts,locked_until,created_at,updated_at FROM users;
DROP TABLE users;
ALTER TABLE users_v2 RENAME TO users;
CREATE UNIQUE INDEX users_one_admin ON users(role) WHERE role='admin';
