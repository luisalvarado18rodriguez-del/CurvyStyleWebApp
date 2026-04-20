SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.get_user_credentials(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
	result1 jsonb;
	_email varchar(150);
BEGIN
	_email := trim(req ->> 'email');

	SELECT
		jsonb_build_object(
			'id', u.id,
			'email', u.email,
			'password_hash', u.password_hash,
			'enable', u.enable
		)
	INTO result1
	FROM core.users u
	WHERE lower(u.email) = lower(_email)
	  AND u.status = true
	LIMIT 1;

	RETURN result1;
END
$function$;
