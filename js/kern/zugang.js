// Zugang zu Supabase aus config.js: { origin, key } oder null, wenn nichts eingetragen ist
const config = window.BEDDL_CONFIG || {};

// Geheime Schlüssel gehören nie in den Browser: "sb_secret_…" oder alte JWT mit der Rolle service_role
function isSecretKey(key) {
  if (/^sb_secret_|service_role/.test(key)) return true;
  try {
    const payload = atob((key.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/'));
    return /"role"\s*:\s*"service_role"/.test(payload);
  } catch (e) {
    return false;
  }
}

export function supabaseAccess() {
  if (!config.supabaseUrl || !config.supabaseKey) return null;
  const key = String(config.supabaseKey).trim();
  if (isSecretKey(key)) return null;
  const origin = String(config.supabaseUrl)
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/, '');
  return { origin, key };
}
