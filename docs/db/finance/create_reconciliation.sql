-- finance.create_reconciliation
-- Performs the daily cash reconciliation (arqueo) for a session.
-- Compares physically counted amounts vs. system-recorded totals.
CREATE OR REPLACE FUNCTION finance.create_reconciliation(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_session_id           INTEGER;
    v_counted_cash         DECIMAL(10, 2);
    v_counted_yape         DECIMAL(10, 2);
    v_counted_card         DECIMAL(10, 2);
    v_system_cash          DECIMAL(10, 2);
    v_system_yape          DECIMAL(10, 2);
    v_system_card          DECIMAL(10, 2);
    v_observation          TEXT;
    v_reconciliation_id    INTEGER;
    v_opened_at            TIMESTAMP WITH TIME ZONE;
    result                 json;
BEGIN
    v_session_id   := (req ->> 'sessionId')::INTEGER;
    v_counted_cash := COALESCE((req ->> 'countedCash')::DECIMAL, 0);
    v_counted_yape := COALESCE((req ->> 'countedYape')::DECIMAL, 0);
    v_counted_card := COALESCE((req ->> 'countedCard')::DECIMAL, 0);
    v_observation  := req ->> 'observation';

    SELECT opened_at INTO v_opened_at
    FROM finance.cash_sessions WHERE id = v_session_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sesión % no encontrada', v_session_id;
    END IF;

    -- Calculate system totals grouped by payment method
    SELECT
        COALESCE(SUM(CASE WHEN pm.name = 'Efectivo'  THEN p.amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN pm.name = 'Yape/Plin' THEN p.amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN pm.name = 'POS Niubiz' THEN p.amount ELSE 0 END), 0)
    INTO v_system_cash, v_system_yape, v_system_card
    FROM sales.orders o
    JOIN sales.payments p        ON p.order_id = o.id
    JOIN sales.payment_methods pm ON pm.id = p.method_id
    WHERE o.created_at >= v_opened_at;

    INSERT INTO finance.reconciliations (
        session_id, counted_cash, counted_yape, counted_card,
        system_cash, system_yape, system_card, observation
    ) VALUES (
        v_session_id, v_counted_cash, v_counted_yape, v_counted_card,
        v_system_cash, v_system_yape, v_system_card, v_observation
    ) RETURNING id INTO v_reconciliation_id;

    SELECT json_build_object(
        'success', true,
        'reconciliationId', v_reconciliation_id,
        'counted', json_build_object('cash', v_counted_cash, 'yape', v_counted_yape, 'card', v_counted_card),
        'system',  json_build_object('cash', v_system_cash,  'yape', v_system_yape,  'card', v_system_card),
        'difference', json_build_object(
            'cash', v_counted_cash - v_system_cash,
            'yape', v_counted_yape - v_system_yape,
            'card', v_counted_card - v_system_card
        )
    ) INTO result;

    RETURN COALESCE(result, '{}'::json);
END
$function$;
