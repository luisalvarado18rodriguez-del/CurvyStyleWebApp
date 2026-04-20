SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.create_user(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
    _result jsonb;
BEGIN
    INSERT INTO core.users (
        email, 
        password_hash, 
        full_name, 
        role
    )
    VALUES (
        trim(req->>'email'),
        req->>'passwordHash',
        trim(req->>'fullName'),
        COALESCE((req->>'role')::core.user_role, 'seller')
    )
    RETURNING jsonb_build_object('id', id, 'email', email) INTO _result;

    RETURN _result;
END
$function$;
