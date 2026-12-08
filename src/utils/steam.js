const STEAM64_BASE = 76561197960265728n;

/**
 * Accepts SteamID64, SteamID2 (STEAM_0:1:123), SteamID3 ([U:1:123])
 * and steamcommunity.com/profiles/<id> links.
 * Returns SteamID64 or null.
 */
export function parseSteamId(input) {
  const value = String(input ?? '').trim();
  if (!value) {
    return null;
  }

  if (/^\d{17}$/.test(value)) {
    return BigInt(value) >= STEAM64_BASE ? value : null;
  }

  const steam2 = value.match(/^STEAM_[0-5]:([01]):(\d+)$/i);
  if (steam2) {
    const auth = BigInt(steam2[1]);
    const account = BigInt(steam2[2]);
    return (STEAM64_BASE + account * 2n + auth).toString();
  }

  const steam3 = value.match(/^\[U:1:(\d+)\]$/i);
  if (steam3) {
    return (STEAM64_BASE + BigInt(steam3[1])).toString();
  }

  const profile = value.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profile) {
    return profile[1];
  }

  return null;
}

export function steamProfileUrl(steamId) {
  return `https://steamcommunity.com/profiles/${steamId}`;
}
