import { getGuildSetting } from '../settings/settingsService.js';

const ADMIN_PERMISSION = 'ManageGuild';

/**
 * Checks whether a member can use a given feature.
 * feature is a settings key like 'access_command_review' or 'access_button_review'.
 * Empty setting = everyone allowed. ManageGuild permission always allowed.
 */
export function hasAccess(guildId, member, feature) {
  const raw = getGuildSetting(guildId, feature);

  if (!raw) {
    return true;
  }

  if (member.guild?.ownerId === member.id) {
    return true;
  }

  if (memberPermissions(member).has(ADMIN_PERMISSION)) {
    return true;
  }

  const roles = raw.split(',').map((id) => id.trim()).filter(Boolean);

  if (roles.length === 0) {
    return true;
  }

  const memberRoles = member.roles?.cache?.map((r) => r.id) ?? [];

  return roles.some((id) => memberRoles.includes(id));
}

function memberPermissions(member) {
  return member.permissions ?? member.memberPermissions ?? { has: () => false };
}
