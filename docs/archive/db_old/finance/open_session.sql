-- finance.open_session
-- Opens a new cash session for a user.
-- Raises an exception if the user already has an open session.
CREATE OR REPLACE FUNCTION finance.open_session(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_user_id         INTEGER;
    v_opening_balance DECIMAL(10, 2);
    v_session_id      INTEGER;
    result            json;
BEGIN
    v_user_id         := (req ->> 'userId')::INTEGER;
    v_opening_balance := COALESCE((req ->> 'openingBalance')::DECIMAL, 0.00);

    -- Guard: one open session per user
    IF EXISTS (
        SELECT 1 FROM finance.cash_sessions
        WHERE user_id = v_user_id AND status = 'open'
    ) THEN
        RAISE EXCEPTION 'El usuario ya tiene una sesión de caja abierta';
    END IF;

    INSERT INTO finance.cash_sessions (user_id, opening_balance, expected_balance, status)
    VALUES (v_user_id, v_opening_balance, v_opening_balance, 'open')
    RETURNING id INTO v_session_id;

    SELECT json_build_object(
        'success',        true,
        'sessionId',      v_session_id,
        'openedAt',       NOW(),
        'openingBalance', v_opening_balance,
        'status',         'open'
    ) INTO result;

    RETURN COALESCE(result, '{}'::json);
END
$function$;
