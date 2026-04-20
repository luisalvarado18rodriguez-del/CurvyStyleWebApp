SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.get_user_login_data(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
	result1 jsonb;
	_user_id integer;
BEGIN
	_user_id := cast(req ->> 'id' as integer);

	UPDATE core.users
	SET last_login = extract(epoch from now())::bigint
	WHERE id = _user_id;

	SELECT
		jsonb_build_object(
			'id', u.id,
			'email', u.email,
			'full_name', u.full_name,
			'role', u.role,
			'created_at', u.created_at
		)
	INTO result1
	FROM core.users u
	WHERE u.id = _user_id
	  AND u.status = true;

	RETURN result1;
END
$function$;
