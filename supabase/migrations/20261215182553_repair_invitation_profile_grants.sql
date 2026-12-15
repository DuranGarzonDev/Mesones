-- The invite edge function validates the caller and provisions the profile.
grant select (id, role, active), insert (id, display_name, role, active)
on public.editor_profiles to service_role;
