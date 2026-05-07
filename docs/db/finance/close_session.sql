-- finance.close_session
-- Closes an open cash session, records the actual balance, and calculates the difference.
CREATE OR REPLACE FUNCTION finance.close_session(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_session_id     INTEGER;
    v_actual_balance DECIMAL(10, 2);
    v_notes          TEXT;
    v_expected       DECIMAL(10, 2);
    v_difference     DECIMAL(10, 2);
    result           json;
BEGIN
    v_session_id     := (req ->> 'sessionId')::INTEGER;
    v_actual_balance := (req ->> 'actualBalance')::DECIMAL;
    v_notes          := req ->> 'notes';

    -- Fetch expected balance from open session
    SELECT expected_balance INTO v_expected
    FROM finance.cash_sessions
    WHERE id = v_session_id AND status = 'open';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No se encontró una sesión abierta con ID %', v_session_id;
    END IF;

    v_difference := v_actual_balance - v_expected;

    UPDATE finance.cash_sessions
    SET
        closed_at        = NOW(),
        actual_balance   = v_actual_balance,
        expected_balance = v_expected,
        difference       = v_difference,
        status           = 'closed',
        notes            = v_notes
    WHERE id = v_session_id;

    SELECT json_build_object(
        'success',         true,
        'sessionId',       v_session_id,
        'closedAt',        NOW(),
        'expectedBalance', v_expected,
        'actualBalance',   v_actual_balance,
        'difference',      v_difference,
        'status',          'closed'
    ) INTO result;

    RETURN COALESCE(result, '{}'::json);
END
$function$;
