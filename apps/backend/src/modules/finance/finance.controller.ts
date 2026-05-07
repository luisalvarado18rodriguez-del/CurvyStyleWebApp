import { Elysia, t } from 'elysia';
import { financeService } from './finance.service';

export const financeController = new Elysia({ prefix: '/finance' })

  // ─── Sessions ────────────────────────────────────────────────────────────

  /** GET /finance/sessions — All sessions (admin view) */
  .get('/sessions', () => financeService.getSessions())

  /** POST /finance/sessions — Open a new cash session */
  .post('/sessions', async ({ body, set }) => {
    try {
      return await financeService.openSession(body);
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    body: t.Object({
      userId: t.Number(),
      openingBalance: t.Number()
    })
  })

  /** GET /finance/sessions/active — Active session for a user */
  .get('/sessions/active', async ({ query, set }) => {
    const userId = Number(query.userId);
    if (!userId) {
      set.status = 400;
      return { error: 'userId query param is required' };
    }
    const session = await financeService.getActiveSession(userId);
    // null means no active session — return 404 so client can decide
    if (!session) {
      set.status = 404;
      return { session: null };
    }
    return { session };
  }, {
    query: t.Object({ userId: t.String() })
  })

  /** PATCH /finance/sessions/:id/close — Close a session */
  .patch('/sessions/:id/close', async ({ params, body, set }) => {
    try {
      const data = { sessionId: Number(params.id), ...body };
      return await financeService.closeSession(data);
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    body: t.Object({
      actualBalance: t.Number(),
      notes: t.Optional(t.String())
    })
  })

  // ─── Cash Transactions ────────────────────────────────────────────────────

  /** POST /finance/sessions/:id/transactions — Register ingreso / egreso */
  .post('/sessions/:id/transactions', async ({ params, body, set }) => {
    try {
      const data = { sessionId: Number(params.id), ...body };
      return await financeService.addTransaction(data as any);
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    body: t.Object({
      type: t.Union([t.Literal('ingreso'), t.Literal('egreso')]),
      amount: t.Number(),
      reason: t.String()
    })
  })

  // ─── Reconciliation ───────────────────────────────────────────────────────

  /** POST /finance/reconciliations — Daily arqueo */
  .post('/reconciliations', async ({ body, set }) => {
    try {
      return await financeService.createReconciliation(body);
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    body: t.Object({
      sessionId: t.Number(),
      countedCash: t.Number(),
      countedYape: t.Number(),
      countedCard: t.Number(),
      observation: t.Optional(t.String())
    })
  });
