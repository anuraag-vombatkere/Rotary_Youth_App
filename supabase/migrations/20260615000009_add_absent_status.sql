-- Add 'absent' value to registration_status enum
-- Must be run as a standalone statement (committed before use)
ALTER TYPE public.registration_status ADD VALUE IF NOT EXISTS 'absent';
