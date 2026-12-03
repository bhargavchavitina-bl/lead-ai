import {
  deleteResearchReport,
  getLatestCompanyReport,
  getLatestLeadReport,
  getResearchJobStatus,
  getResearchReportById,
  listResearchReports,
  rerunResearchReport,
  startCompanyResearch,
  startLeadResearch,
} from '../services/research/research.service.js';

export async function postCompanyResearch(req, res) {
  const result = await startCompanyResearch(
    req.user.id,
    req.params.companyId,
    req.validated?.body || {}
  );
  res.status(202).json({
    success: true,
    data: {
      report: result.report,
      duplicatePrevented: result.duplicatePrevented,
    },
  });
}

export async function postLeadResearch(req, res) {
  const result = await startLeadResearch(
    req.user.id,
    req.params.leadId,
    req.validated?.body || {}
  );
  res.status(202).json({
    success: true,
    data: {
      report: result.report,
      duplicatePrevented: result.duplicatePrevented,
    },
  });
}

export async function getJobStatus(req, res) {
  const report = await getResearchJobStatus(req.user.id, req.params.reportId);
  res.status(200).json({
    success: true,
    data: {
      report,
      status: report.status,
      stageMessage: report.stageMessage,
    },
  });
}

export async function getLatestForCompany(req, res) {
  const report = await getLatestCompanyReport(req.user.id, req.params.companyId);
  res.status(200).json({ success: true, data: { report } });
}

export async function getLatestForLead(req, res) {
  const report = await getLatestLeadReport(req.user.id, req.params.leadId);
  res.status(200).json({ success: true, data: { report } });
}

export async function getReportsHistory(req, res) {
  const result = await listResearchReports(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getReportById(req, res) {
  const report = await getResearchReportById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { report } });
}

export async function postRerunReport(req, res) {
  const result = await rerunResearchReport(req.user.id, req.params.id);
  res.status(202).json({
    success: true,
    data: {
      report: result.report,
      duplicatePrevented: result.duplicatePrevented,
    },
  });
}

export async function removeReport(req, res) {
  await deleteResearchReport(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'Research report deleted.' } });
}
