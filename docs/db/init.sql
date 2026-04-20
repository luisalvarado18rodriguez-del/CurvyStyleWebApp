-- Curvystyle - Database Initialization
-- Created: 2026-04-19

-- Create schemas for modularization
CREATE SCHEMA IF NOT EXISTS core;      -- Identity & User Layer
CREATE SCHEMA IF NOT EXISTS inventory; -- Products, Stock & Matrix
CREATE SCHEMA IF NOT EXISTS sales;     -- POS, Sales & Items
CREATE SCHEMA IF NOT EXISTS finance;   -- Cash Sessions & Reports

-- Set default search path
SET search_path TO core, inventory, sales, finance, public;
