-- Run ONCE as the PostgreSQL administrator against the postgres database.
-- Replace the placeholder password before running. Match DB_PASSWORD in .env.
-- Run in autocommit mode: CREATE DATABASE cannot run inside a transaction.
CREATE ROLE django_teacher WITH LOGIN PASSWORD 'choose-your-own-local-password';
CREATE DATABASE django_classroom OWNER django_teacher;

-- Optional, local classroom testing only: Django creates a temporary test DB.
-- The normal application does not need CREATEDB.
ALTER ROLE django_teacher CREATEDB;
