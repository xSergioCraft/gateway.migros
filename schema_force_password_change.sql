-- Run this once on an existing database to support staff-created accounts.
alter table users
  add column if not exists force_password_change boolean not null default false;
