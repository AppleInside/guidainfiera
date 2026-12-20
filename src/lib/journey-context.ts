export const editionId = 'fivi-bologna-2026' as const;
const testKey = `guidainfiera-test-${editionId}`;
export function isAnalyticsTest() {
  try {
    const param = new URLSearchParams(location.search).get('analytics_test');
    if (param === '1' || param === '0') localStorage.setItem(testKey, param);
    return navigator.webdriver === true || localStorage.getItem(testKey) === '1';
  } catch { return false; }
}
export function setAnalyticsTest(enabled: boolean) {
  try { localStorage.setItem(testKey, enabled ? '1' : '0'); } catch { /* no persistence */ }
}
