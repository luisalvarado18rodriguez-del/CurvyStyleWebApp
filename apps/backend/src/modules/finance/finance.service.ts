import sql from '../../db/config';

export const financeService = {
  /** Opens a new cash session for a user. Fails if one is already open. */
  openSession: async (data: { userId: number; openingBalance: number }) => {
    const [res] = await sql`SELECT finance.open_session(${sql.json(data)}::json) as result`;
    return res.result;
  },

  /** Returns the active (open) session for a user, or null. */
  getActiveSession: async (userId: number) => {
    const payload = { userId };
    const [res] = await sql`SELECT finance.get_active_session(${sql.json(payload)}::json) as result`;
    return res.result;
  },

  /** Closes an open session. Records actual balance and computes difference. */
  closeSession: async (data: { sessionId: number; actualBalance: number; notes?: string }) => {
    const [res] = await sql`SELECT finance.close_session(${sql.json(data)}::json) as result`;
    return res.result;
  },

  /** Adds an ingreso or egreso movement to an open session. */
  addTransaction: async (data: { sessionId: number; type: 'ingreso' | 'egreso'; amount: number; reason: string }) => {
    const [res] = await sql`SELECT finance.add_cash_transaction(${sql.json(data)}::json) as result`;
    return res.result;
  },

  /** Creates the daily arqueo (reconciliation) for a session. */
  createReconciliation: async (data: {
    sessionId: number;
    countedCash: number;
    countedYape: number;
    countedCard: number;
    observation?: string;
  }) => {
    const [res] = await sql`SELECT finance.create_reconciliation(${sql.json(data)}::json) as result`;
    return res.result;
  },

  /** Returns all cash sessions, most recent first. */
  getSessions: async () => {
    const [res] = await sql`SELECT finance.get_sessions('{}'::json) as result`;
    return res.result;
  },
};
