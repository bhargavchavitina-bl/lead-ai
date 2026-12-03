import { Router } from 'express';
import {
  getCompanies,
  getCompany,
  postCompany,
  putCompany,
  removeCompany,
} from '../controllers/companies.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCompanySchema,
  updateCompanySchema,
} from '../validators/companies.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', getCompanies);
router.get('/:id', getCompany);
router.post('/', validate({ body: createCompanySchema }), postCompany);
router.put('/:id', validate({ body: updateCompanySchema }), putCompany);
router.delete('/:id', removeCompany);

export default router;
