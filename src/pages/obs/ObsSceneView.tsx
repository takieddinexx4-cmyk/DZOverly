import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { ObsWidgetView } from './ObsWidgetView';

export const ObsSceneView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const sceneId = searchParams.get('id') || 'main-scene';
  const scenes = useAppStore((s) => s.scenes);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.body.style.background = '';
      document.documentElement.style.background = '';
    };
  }, []);

  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];

  if (!scene || scene.items.length === 0) {
    return (
      <div className="w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center text-xs text-zinc-400">
        DZOverlay Unified Scene ({sceneId}) — Add widgets in Link Scenes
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
