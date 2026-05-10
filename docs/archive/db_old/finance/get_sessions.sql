-- finance.get_sessions
-- Returns all cash sessions ordered by most recent, with user name and totals.
CREATE OR REPLACE FUNCTION finance.get_sessions(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    result json;
BEGIN
    SELECT json_agg(
        json_build_object(
            'id',              cs.id,
            'userId',          cs.user_id,
            'userName',        u.full_name,
            'openedAt',        cs.opened_at,
            'closedAt',        cs.closed_at,
            'openingBalance',  cs.opening_balance,
            'expectedBalance', cs.expected_balance,
            'actualBalance',   cs.actual_balance,
            'difference',      cs.difference,
            'status',          cs.status,
            'notes',           cs.notes
        ) ORDER BY cs.opened_at DESC
    ) INTO result
    FROM finance.cash_sessions cs
    LEFT JOIN core.users u ON cs.user_id = u.id;

    RETURN COALESCE(result, '[]'::json);
END
$function$;
