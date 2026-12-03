import {
  createCompany,
  deleteCompany,
  getCompanyById,
  listCompanies,
  updateCompany,
} from '../services/companies.service.js';

export async function getCompanies(req, res) {
  const result = await listCompanies(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getCompany(req, res) {
  const company = await getCompanyById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { company } });
}

export async function postCompany(req, res) {
  const company = await createCompany(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { company } });
}

export async function putCompany(req, res) {
  const company = await updateCompany(req.user.id, req.params.id, req.validated.body);
  res.status(200).json({ success: true, data: { company } });
}

export async function removeCompany(req, res) {
  await deleteCompany(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Company deleted.' } });
}
