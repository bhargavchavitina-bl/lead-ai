import {
  addConversationMessage,
  classifyConversationById,
  createOutreachDraftFromConversation,
  getConversationById,
  getConversationMessages,
  ingestAndClassifyReply,
  listConversations,
  rescheduleFollowUpAfterOof,
  syncGmailReplies,
  updateConversation,
} from '../services/conversations.service.js';

export async function getConversations(req, res) {
  const result = await listConversations(req.user.id, req.query);
  res.status(200).json({ success: true, data: result });
}

export async function getConversation(req, res) {
  const conversation = await getConversationById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { conversation } });
}

export async function getMessages(req, res) {
  const result = await getConversationMessages(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: result });
}

export async function patchConversation(req, res) {
  const conversation = await updateConversation(
    req.user.id,
    req.params.id,
    req.validated.body
  );
  res.status(200).json({ success: true, data: { conversation } });
}

export async function postMessage(req, res) {
  const message = await addConversationMessage(
    req.user.id,
    req.user.name,
    req.params.id,
    req.validated.body
  );
  res.status(201).json({ success: true, data: { message } });
}

export async function postIngestReply(req, res) {
  const result = await ingestAndClassifyReply(req.user.id, req.validated.body);
  res.status(result.duplicate ? 200 : 201).json({ success: true, data: result });
}

export async function postClassifyConversation(req, res) {
  const conversation = await classifyConversationById(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { conversation } });
}

export async function postSyncGmailReplies(req, res) {
  const result = await syncGmailReplies(req.user.id);
  res.status(200).json({ success: true, data: result });
}

export async function postDraftReplyFromConversation(req, res) {
  const result = await createOutreachDraftFromConversation(
    req.user.id,
    req.params.id,
    req.validated.body
  );
  res.status(201).json({ success: true, data: result });
}

export async function postRescheduleOofFollowUp(req, res) {
  const result = await rescheduleFollowUpAfterOof(
    req.user.id,
    req.params.id,
    req.validated.body
  );
  res.status(201).json({ success: true, data: result });
}
