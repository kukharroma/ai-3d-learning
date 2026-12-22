import { tr } from './i18n/index.ts';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { AnimatePresence, motion } from 'framer-motion';
import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { NoToneMapping } from 'three';
import { JourneyHud } from './journey/JourneyHud';
import { useJourney } from './journey/store';
import { HUDS, WORLDS } from './scenes';
import { useApp } from './store/app';
import { useModels } from './store/models';
import { Backdrop } from './three/Backdrop';
import { CameraRig } from './three/CameraRig';
import { CameraPad, PlaybackBar, SceneRail, useShortcuts } from './ui/Chrome';
import { InfoPanel } from './ui/InfoPanel';
import { Intro } from './ui/Intro';
import { Search } from './ui/Search';
import { TopBar } from './ui/TopBar';

/** Помилка однієї сцени не має валити весь застосунок. */
class Boundary extends Component<{ children: ReactNode; fallback: (e: Error) => ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(error); }
  render() { return this.state.error ? this.props.fallback(this.state.error) : this.props.children; }
}

export function useScene() {
  const { mode, explore, journey } = useApp();
  const frames = useJourney((s) => s.frames);
  return mode === 'explore' ? explore.scene : (frames[journey.frame] ?? frames[frames.length - 1]).stage.scene;
}

function Stage3D() {
  const scene = useScene(), ready = useModels((s) => !!s.models), select = useApp((s) => s.select);
  const World = WORLDS[scene];
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 40, near: 0.1, far: 2000, position: [10, 9, 60] }} gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: NoToneMapping }}
      onPointerMissed={(e) => { if (e.type === 'click') select(null); }}>
      <CameraRig />
      <Backdrop />
      <Suspense fallback={null}>{ready && <World key={scene} />}</Suspense>
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.55} luminanceSmoothing={0.35} radius={0.7} />
        <Vignette eskil={false} offset={0.25} darkness={0.62} />
      </EffectComposer>
    </Canvas>
  );
}

export function App() {
  const { mode, explore, select, intro, search } = useApp();
  const scene = useScene(), ready = useModels((s) => !!s.models);
  useEffect(() => { void useModels.getState().load(); }, []);
  useShortcuts();
  const Hud = HUDS[scene];
  return (
    <div className="relative h-full overflow-hidden">
      <Boundary fallback={(e) => <div className="grid h-full place-items-center p-8 text-center"><p>{tr('Не вдалося показати 3D-сцену: ')}{e.message}<br /><button type="button" className="mt-3 text-data underline" onClick={() => location.reload()}>{tr('Перезавантажити')}</button></p></div>}>
        <div className="absolute inset-0"><Stage3D /></div>
      </Boundary>
      {/* Коротке затемнення ховає компіляцію шейдерів нової сцени */}
      <motion.div key={scene} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} className="pointer-events-none absolute inset-0 bg-void" />
      <div className="pointer-events-none absolute inset-0">
        <TopBar />
        {!intro && ready && (
          <Boundary key={`${mode}-${scene}`} fallback={(e) => <p className="absolute top-20 left-20 text-err">{tr('Панель не працює: ')}{e.message}</p>}>
            {mode === 'explore' ? (
              <>
                <SceneRail />
                <Hud />
                <PlaybackBar />
                <AnimatePresence mode="wait">{explore.selected && <InfoPanel id={explore.selected} onClose={() => select(null)} />}</AnimatePresence>
              </>
            ) : <JourneyHud />}
            <CameraPad />
          </Boundary>
        )}
        <AnimatePresence>{intro && <Intro key="intro" />}</AnimatePresence>
        <AnimatePresence>{search && <Search key="search" />}</AnimatePresence>
      </div>
    </div>
  );
}
