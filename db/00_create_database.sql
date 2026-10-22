-- Smart Career & Internship Platform (SSCIP)
-- Step 1. Execute connected to an existing PostgreSQL database (for example 'postgres').
-- CREATE DATABASE cannot execute inside a transaction.
-- Database name chosen for this implementation; change only if your team prefers another name.
CREATE DATABASE smart_career_ai
    WITH ENCODING = 'UTF8'
    TEMPLATE = template0;

-- Step 2. Connect to smart_career_ai and execute 01_schema.sql.
-- In psql terminal: \connect smart_career_ai
-- In pgAdmin: open Query Tool for the new smart_career_ai database.
