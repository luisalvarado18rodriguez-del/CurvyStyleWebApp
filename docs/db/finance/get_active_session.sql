-- finance.get_active_session
-- Returns the open cash session for a given user, including totals and transactions.
-- Returns null (as JSON null) if no open session exists.
CREATE OR REPLACE FUNCTION finance.get_active_session(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    v_user_id INTEGER;
    result    json;
BEGIN
    v_user_id := (req ->> 'userId')::INTEGER;

    SELECT json_build_object(
        'id',              cs.id,
        'userId',          cs.user_id,
        'openedAt',        cs.opened_at,
        'openingBalance',  cs.opening_balance,
        'expectedBalance', cs.expected_balance,
        'status',          cs.status,
        'notes',           cs.notes,
        'totalSales', COALESCE((
            SELECT SUM(o.total)
            FROM sales.orders o
            WHERE o.created_at >= cs.opened_at
        ), 0),
        'transactions', COALESCE((
            SELECT json_agg(
                json_build_object(
                    'id',        ct.id,
                    'type',      ct.type,
                    'amount',    ct.amount,
                    'reason',    ct.reason,
                    'createdAt', ct.created_at
                ) ORDER BY ct.created_at DESC
            )
            FROM finance.cash_transactions ct
            WHERE ct.session_id = cs.id
        ), '[]'::json)
    ) INTO result
    FROM finance.cash_sessions cs
    WHERE cs.user_id = v_user_id AND cs.status = 'open'
    LIMIT 1;

    -- Returns JSON null if no active session — frontend checks for this
    RETURN result;
END
$function$;
