import policyUtils from '../shared/appUpdatePolicy.cjs';
const { buildCode, safeStoreUrl } = policyUtils;

// Set these only after the production release is actually available on Play.
export function getAppReleasePolicy(env = process.env, platform = 'android') {
  const packageName = env.ANDROID_PACKAGE || 'com.sergicruga.eventoapp';
  const latest = buildCode(env.ANDROID_LATEST_VERSION_CODE || env.LATEST_VERSION_CODE);
  const published = String(env.ANDROID_RELEASE_PUBLISHED || '').trim().toLowerCase() === 'true';
  const available = platform === 'android' && published && latest > 0;
  const minimum = buildCode(env.ANDROID_MIN_VERSION_CODE || env.MIN_VERSION_CODE);
  return {
    platform, packageName, available,
    latestVersion: env.ANDROID_LATEST_VERSION || env.LATEST_VERSION || null,
    latestVersionCode: available ? latest : 0,
    minVersionCode: available && minimum <= latest ? minimum : 0,
    required: false,
    storeUrl: safeStoreUrl(env.ANDROID_STORE_URL || env.STORE_URL, packageName),
  };
}
