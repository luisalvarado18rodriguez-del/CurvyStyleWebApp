SET search_path TO core, public;

CREATE OR REPLACE FUNCTION core.delete_user(req jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
    _id integer;
BEGIN
    _id := (req->>'id')::integer;

    UPDATE core.users
    SET status = false,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = _id;

    RETURN jsonb_build_object('id', _id, 'deleted', true);
END
$function$;
