export function buildObsWidgetUrl(
  widgetType: string,
  uid: string,
  tiktokUsername: string,
  extraParams?: Record<string, string | number>
): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://dzoverlay.github.io/';
  const params = new URLSearchParams();
  params.set('uid', uid);
  if (tiktokUsername) {
    params.set('user', tiktokUsername);
  }
  if (extraParams) {
    Object.entries(extraParams).forEach(([k, v]) => params.set(k, String(v)));
  }
  return `${base}#/widgets/${widgetType}?${params.toString()}`;
}

export function buildObsSceneUrl(sceneId: string, uid: string, tiktokUsername: string): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://dzoverlay.github.io/';
  const params = new URLSearchParams();
  params.set('id', sceneId);
  params.set('uid', uid);
  if (tiktokUsername) {
    params.set('user', tiktokUsername);
  }
  return `${base}#/scene?${params.toString()}`;
}
