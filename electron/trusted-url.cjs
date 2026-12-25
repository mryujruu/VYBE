const DEV_HOST = '127.0.0.1';
const DEV_PORT = '5173';

function isTrustedRendererUrl(value, allowDev = false) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('vybe://app/')) return true;
  if (!allowDev) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' &&
      url.hostname === DEV_HOST &&
      url.port === DEV_PORT &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

module.exports = { isTrustedRendererUrl };
