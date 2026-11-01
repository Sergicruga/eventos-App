function buildCode(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return 0;
  if (!/^\d+$/.test(String(value).trim())) return 0;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}
function playStoreUrl(applicationId) {
  return `https://play.google.com/store/apps/details?id=${encodeURIComponent(applicationId)}`;
}
function safeStoreUrl(value, applicationId) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === 'play.google.com' && !url.port && !url.username && !url.password
      && url.pathname === '/store/apps/details' && url.searchParams.get('id') === applicationId) return url.toString();
  } catch {}
  return playStoreUrl(applicationId);
}
function getUpdateDecision(installedCode, applicationId, policy) {
  const current = buildCode(installedCode);
  const latest = buildCode(policy?.latestVersionCode);
  if (!current || !latest || !applicationId) return null;
  if (policy?.available !== undefined && policy.available !== true) return null;
  if (policy?.platform && policy.platform !== 'android') return null;
  if (policy?.packageName && policy.packageName !== applicationId) return null;
  if (latest <= current) return null;
  const min = buildCode(policy.minVersionCode);
  return {
    latestVersionCode: latest,
    required: (min <= latest && min > current) || policy.required === true,
    storeUrl: safeStoreUrl(policy.storeUrl, applicationId),
  };
}
function shouldPrompt(lastPrompt, installedCode, latestCode, now = Date.now()) {
  if (!lastPrompt || lastPrompt.installedCode !== buildCode(installedCode)
    || lastPrompt.latestCode !== buildCode(latestCode)) return true;
  const elapsed = now - Number(lastPrompt.at);
  return !Number.isFinite(elapsed) || elapsed < 0 || elapsed >= 86400000;
}
module.exports = { buildCode, playStoreUrl, safeStoreUrl, getUpdateDecision, shouldPrompt };
