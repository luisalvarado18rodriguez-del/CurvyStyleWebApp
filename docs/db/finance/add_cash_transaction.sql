-- finance.add_cash_transaction
-- Registers a petty-cash movement (ingreso/egreso) within an open session
-- and updates the session's expected_balance accordingly.
CREATE OR REPLACE FUNCTION finance.add_cash_transaction(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_session_id     INTEGER;
    v_type           VARCHAR(20);
    v_amount         DECIMAL(10, 2);
    v_reason         VARCHAR(255);
    v_transaction_id INTEGER;
    v_balance_delta  DECIMAL(10, 2);
    result           json;
BEGIN
    v_session_id := (req ->> 'sessionId')::INTEGER;
    v_type       := req ->> 'type';
    v_amount     := (req ->> 'amount')::DECIMAL;
    v_reason     := req ->> 'reason';

    IF NOT EXISTS (SELECT 1 FROM finance.cash_sessions WHERE id = v_session_id AND status = 'open') THEN
        RAISE EXCEPTION 'La sesión de caja con ID % no está abierta', v_session_id;
    END IF;

    IF v_type NOT IN ('ingreso', 'egreso') THEN
        RAISE EXCEPTION 'Tipo inválido: %. Use ingreso o egreso', v_type;
    END IF;

    INSERT INTO finance.cash_transactions (session_id, type, amount, reason)
    VALUES (v_session_id, v_type, v_amount, v_reason)
    RETURNING id INTO v_transaction_id;

    v_balance_delta := CASE WHEN v_type = 'ingreso' THEN v_amount ELSE -v_amount END;

    UPDATE finance.cash_sessions
    SET expected_balance = expected_balance + v_balance_delta
    WHERE id = v_session_id;

    SELECT json_build_object(
        'success', true, 'transactionId', v_transaction_id,
        'type', v_type, 'amount', v_amount, 'reason', v_reason
    ) INTO result;

    RETURN COALESCE(result, '{}'::json);
END
$function$;
