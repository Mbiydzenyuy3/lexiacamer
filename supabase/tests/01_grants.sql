-- Table privileges, mirroring what Supabase applies by default.
-- RLS is what restricts ROWS; these grants are the coarse layer underneath.
-- Note anon gets SELECT on everything, exactly as in a real Supabase project:
-- the protection comes from RLS, not from withholding table grants. Testing
-- against a stricter shim would prove less than production actually enforces.
grant usage on schema public to authenticated, anon;

grant select, insert, update, delete
  on all tables in schema public to authenticated;
-- Function grants come from the default privileges set in 00_local_shim.sql.
-- Re-granting them all here would hide a function that was revoked on purpose.

grant select on all tables in schema public to anon;
grant insert on school_access_requests to anon;
