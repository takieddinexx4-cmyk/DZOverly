import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { ObsWidgetView } from './ObsWidgetView';

export const ObsSceneView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const sceneId = searchParams.get('id') || 'main-scene';
  const scenes = useAppStore((s) => s.scenes);

  useEffect(() => {
    document.documentElement.classList.add('obs-transparent');
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.documentElement.classList.remove('obs-transparent');
      document.body.style.background = '';
      document.documentElement.style.background = '';
    };
  }, []);

  const storedScene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
  // Layout carried in the link wins (standalone OBS profile).
  let urlItems: Array<{ id: string; widgetType: string; x: number; y: number; width: number; height: number }> | null = null;
  try {
    const raw = searchParams.get('items');
    if (raw) {
      const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
      if (Array.isArray(parsed)) {
        urlItems = parsed
          .filter((i) => typeof i.t === 'string')
          .map((i, idx) => ({
            id: `url-${idx}`,
            widgetType: String(i.t),
            x: Number(i.x) || 0,
            y: Number(i.y) || 0,
            width: Number(i.w) || 30,
            height: Number(i.h) || 20,
          }));
      }
    }
  } catch {
    urlItems = null;
  }
  const scene = urlItems
    ? { id: sceneId, name: storedScene?.name ?? sceneId, resolution: storedScene?.resolution ?? '1920x1080' as const, items: urlItems.map((i) => ({ ...i, label: i.widgetType })) }
    : storedScene;

  if (!scene || scene.items.length === 0) {
    return (
      <div className="w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center text-xs text-zinc-400">
        DZOverlay Scene ({sceneId}) — waiting: add widgets in Link Scenes and re-copy the link
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen bg-transparent overflow-hidden">
      {scene.items.map((item) => (
        <div
          key={item.id}
          style={{
            position: 'absolute',
            left: `${item.x}%`,
            top: `${item.y}%`,
            width: `${item.width}%`,
            height: `${item.height}%`,
          }}
          className="overflow-hidden"
        >
          <ObsWidgetView forcedType={item.widgetType} />
        </div>
      ))}
    </div>
  );
};
