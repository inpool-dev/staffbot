const drafts = new Map();

const draftKey = (guildId, userId) => `${guildId}:${userId}`;

export function createDefaultDraft(channelId) {
  return {
    title: '',
    description: '',
    prizes: [],
    durationMinutes: 60,
    channelId,
  };
}

export function getDraft(guildId, userId, fallbackChannelId) {
  const key = draftKey(guildId, userId);
  let draft = drafts.get(key);

  if (!draft) {
    draft = createDefaultDraft(fallbackChannelId);
    drafts.set(key, draft);
  }

  return draft;
}

export function updateDraft(guildId, userId, fallbackChannelId, patch) {
  const draft = getDraft(guildId, userId, fallbackChannelId);
  Object.assign(draft, patch);
  return draft;
}

export function resetDraft(guildId, userId, channelId) {
  const draft = createDefaultDraft(channelId);
  drafts.set(draftKey(guildId, userId), draft);
  return draft;
}

export function removeDraft(guildId, userId) {
  drafts.delete(draftKey(guildId, userId));
}
