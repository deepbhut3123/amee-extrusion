import { Router } from 'express';
import { requireAuth } from '../auth.js';
import { actionCatalog, menuCatalog } from '../permissions.js';

export const accessRouter = Router();
accessRouter.use(requireAuth);
accessRouter.get('/catalog', (_request, response) => {
  response.json({ menus: menuCatalog, actions: actionCatalog });
});
