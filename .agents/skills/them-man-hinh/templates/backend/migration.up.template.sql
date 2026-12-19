-- Migration UP: <NNN>_<mo_ta_ngan>.up.sql
-- Quy ước: snake_case tiếng Anh, tiền tệ INTEGER VND, ràng buộc pk_/fk_/uq_/ck_/idx_.

CREATE TABLE <table_name> (
  id INTEGER GENERATED ALWAYS AS IDENTITY,
  branch_id INTEGER NOT NULL,
  name VARCHAR(150) NOT NULL,
  amount_vnd INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ NULL,

  CONSTRAINT pk_<table_name> PRIMARY KEY (id),
  CONSTRAINT fk_<table_name>_branch_id FOREIGN KEY (branch_id) REFERENCES branches (id),
  CONSTRAINT ck_<table_name>_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_<table_name>_amount_non_negative CHECK (amount_vnd >= 0)
);

CREATE INDEX idx_<table_name>_branch_created
  ON <table_name> (branch_id, created_at DESC)
  WHERE deleted_at IS NULL;
