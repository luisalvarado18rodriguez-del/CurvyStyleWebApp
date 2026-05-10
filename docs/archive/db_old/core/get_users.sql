SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.get_users(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
    _result jsonb;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', u.id,
            'email', u.email,
            'fullName', u.full_name,
            'role', u.role,
            'status', u.status,
            'enable', u.enable,
            'createdAt', u.created_at,
            'lastLogin', u.last_login
        ) ORDER BY u.id DESC
    ) INTO _result
    FROM core.users u
    WHERE u.status = true;

    RETURN COALESCE(_result, '[]'::jsonb);
END
$function$;
