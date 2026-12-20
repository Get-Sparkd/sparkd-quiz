import { Router } from 'express';
import { QuizController } from '../controllers/quizController.js';
import { requireAdmin } from '../middleware/adminAuth.js';

// Dumb routes: wire HTTP -> controller -> result object -> response.
export function quizRoutes() {
  const router = Router();
  const controller = new QuizController();

  router.get('/quiz', async (req, res) => {
    const result = await controller.getConfig();
    return res.status(result.status).json(result);
  });

  router.post('/submissions', async (req, res) => {
    const result = await controller.submit(req.body);
    return res.status(result.status).json(result);
  });

  router.post('/events', async (req, res) => {
    const result = await controller.trackEvent(req.body);
    return res.status(result.status).json(result);
  });

  router.post('/admin/login', async (req, res) => {
    const result = await controller.adminLogin(req.body, req.ip);
    return res.status(result.status).json(result);
  });

  router.get('/admin/submissions', requireAdmin, async (req, res) => {
    const result = await controller.listLeads();
    return res.status(result.status).json(result);
  });

  router.get('/admin/submissions/export.csv', requireAdmin, async (req, res) => {
    const result = await controller.exportLeadsCsv();
    if (result.error) return res.status(result.status).json(result);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sparkd-quiz-leads.csv"');
    return res.status(200).send(result.data);
  });

  router.get('/admin/submissions/:id', requireAdmin, async (req, res) => {
    const result = await controller.getLead(req.params.id);
    return res.status(result.status).json(result);
  });

  router.put('/admin/quiz', requireAdmin, async (req, res) => {
    const result = await controller.updateConfig(req.body);
    return res.status(result.status).json(result);
  });

  return router;
}
