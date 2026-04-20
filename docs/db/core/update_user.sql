SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.update_user(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
    _id integer;
    _result jsonb;
BEGIN
    _id := (req->>'id')::integer;

    UPDATE core.users
    SET email = COALESCE(trim(req->>'email'), email),
        password_hash = COALESCE(req->>'passwordHash', password_hash),
        full_name = COALESCE(trim(req->>'fullName'), full_name),
        role = COALESCE((req->>'role')::core.user_role, role),
        enable = COALESCE((req->>'enable')::boolean, enable),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = _id
      AND status = true
    RETURNING jsonb_build_object('id', id, 'email', email) INTO _result;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado o inactivo';
    END IF;

    RETURN _result;
END
$function$;
