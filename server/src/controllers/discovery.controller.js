import {
  deleteDiscoveryJob,
  dismissProspect,
  getDiscoveryJobById,
  listDiscoveryJobs,
  saveProspectToWorkspace,
  startDiscoveryJob,
} from '../services/discovery/discovery.service.js';

export async function postDiscoveryJob(req, res) {
  const result = await startDiscoveryJob(req.user.id, req.validated.body);
  res.status(202).json({
    success: true,
    data: result,
  });
}

export async function getDiscoveryJobs(req, res) {
  const result = await listDiscoveryJobs(req.user.id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getDiscoveryJob(req, res) {
  const job = await getDiscoveryJobById(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    data: { job },
  });
}

export async function removeDiscoveryJob(req, res) {
  await deleteDiscoveryJob(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    data: { message: 'Discovery job deleted.' },
  });
}

export async function postSaveProspect(req, res) {
  const result = await saveProspectToWorkspace(
    req.user.id,
    req.params.id,
    req.validated?.body || {}
  );
  res.status(201).json({
    success: true,
    data: result,
  });
}

export async function patchDismissProspect(req, res) {
  const prospect = await dismissProspect(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    data: { prospect },
  });
}
