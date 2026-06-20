-- Stores short-lived OTPs for signup email verification.
-- Only accessed via service role in Edge Functions — no public RLS policies.
CREATE TABLE public.otp_verifications (
  email      TEXT        PRIMARY KEY,
  otp        TEXT        NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;
-- No policies = no access for authenticated/anon users
