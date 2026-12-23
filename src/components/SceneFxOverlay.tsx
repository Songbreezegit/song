import { useState } from 'react';
import { FlyingProp } from './SketchIllustration';
import {
  boxToStyle,
  SCENE_INTERACTIONS,
  type SceneGeometry,
} from '../data/sceneInteractions';

type SecondaryScene = 'work-studio' | 'notes-studio' | 'about-studio' | 'contact-studio';

function sparkPath(cx: number, cy: number, r: number) {
  const inner = Math.round(r * 0.2);
  return `M${cx} ${cy - r}Q${cx + inner} ${cy - inner} ${cx + r} ${cy}Q${cx + inner} ${cy + inner} ${cx} ${cy + r}Q${cx - inner} ${cy + inner} ${cx - r} ${cy}Q${cx - inner} ${cy - inner} ${cx} ${cy - r}Z`;
}

function renderSceneSvg(scene: SecondaryScene, geo: SceneGeometry) {
  if (scene === 'work-studio') {
    const cfg = SCENE_INTERACTIONS['work-studio'];
    const tip = geo.toSvg(cfg.stylusTip);
    const top = geo.toSvg(cfg.cardTop);
    const right = geo.toSvg(cfg.cardRight);
    return (
      <>
        <path
          className="fx-work-stroke"
          d={`M${tip.x + 24} ${tip.y - 7}h35l-18 21h-35z`}
          pathLength="1"
          strokeWidth="5"
        />
        <path
          className="fx-work-stroke fx-delay-1"
          d={`M${tip.x + 18} ${tip.y - 21} C ${tip.x + 26} ${tip.y - 138}, ${top.x - 20} ${top.y + 113}, ${top.x} ${top.y + 22}`}
          pathLength="1"
          strokeWidth="4.5"
        />
        <g className="fx-work-card">
          <rect x={top.x - 30} y={top.y - 22} width="60" height="44" rx="10" strokeWidth="4" />
          <path className="fx-work-bar" d={`M${top.x - 16} ${top.y - 4}h32`} pathLength="1" strokeWidth="5" />
          <path className="fx-work-bar fx-delay-1" d={`M${top.x - 16} ${top.y + 10}h20`} pathLength="1" strokeWidth="4" />
        </g>
        <g className="fx-work-check">
          <circle cx={right.x} cy={right.y} r="22" strokeWidth="4" />
          <path d={`M${right.x - 9} ${right.y + 1}l6 6 12-14`} pathLength="1" strokeWidth="5" />
        </g>
        <path className="fx-spark" d={sparkPath(tip.x, tip.y - 18, 22)} fill="currentColor" stroke="none" />
      </>
    );
  }

  if (scene === 'notes-studio') {
    const cfg = SCENE_INTERACTIONS['notes-studio'];
    const note = geo.toSvg(cfg.notebookOrigin);
    const cat = geo.toSvg(cfg.sleepCat);
    return (
      <>
        <g className="fx-notes-lines" strokeWidth="5">
          <path d={`M${note.x - 8} ${note.y - 25}l78 13`} pathLength="1" />
          <path className="fx-delay-1" d={`M${note.x - 20} ${note.y - 6}l86 14`} pathLength="1" />
          <path className="fx-delay-2" d={`M${note.x - 34} ${note.y + 13}l55 9`} pathLength="1" />
          <circle className="fx-notes-dot" cx={note.x + 34} cy={note.y + 25} r="4" fill="currentColor" stroke="none" />
        </g>
        <g className="fx-notes-zzz" strokeWidth="5.5">
          <path d={`M${cat.x - 24} ${cat.y - 8}l20 -3-15 20 20 -3`} />
          <path className="fx-delay-1" d={`M${cat.x + 10} ${cat.y - 44}l24 -2-18 24 24 -2`} />
          <path className="fx-delay-2" d={`M${cat.x + 46} ${cat.y - 86}l28 0-22 28 28 0`} />
        </g>
      </>
    );
  }

  if (scene === 'about-studio') {
    const cfg = SCENE_INTERACTIONS['about-studio'];
    const rw = geo.toSvg(cfg.rearWheel);
    const rr = geo.toSvgRadius(cfg.rearWheel.r);
    const fw = geo.toSvg(cfg.frontWheel);
    const fr = geo.toSvgRadius(cfg.frontWheel.r);
    const lens = geo.toSvg(cfg.cameraLens);
    const breeze = geo.toSvg(cfg.breezeAnchor);
    const bell = geo.toSvg(cfg.basketBell);
    return (
      <>
        <circle
          className="fx-wheel-ring"
          cx={rw.x}
          cy={rw.y}
          r={Math.round(rr * 0.72)}
          strokeWidth="4.5"
          strokeDasharray="24 20"
        />
        <circle
          className="fx-wheel-ring fx-wheel-front"
          cx={fw.x}
          cy={fw.y}
          r={Math.round(fr * 0.72)}
          strokeWidth="4.5"
          strokeDasharray="24 20"
        />
        <g className="fx-breeze" strokeWidth="5">
          <path d={`M${breeze.x + 28} ${breeze.y - 36}h-120`} pathLength="1" />
          <path className="fx-delay-1" d={`M${breeze.x + 10} ${breeze.y}h-152`} pathLength="1" />
          <path className="fx-delay-2" d={`M${breeze.x + 36} ${breeze.y + 38}h-104`} pathLength="1" />
        </g>
        <g className="fx-shutter">
          <circle cx={lens.x} cy={lens.y} r="28" strokeWidth="4" />
          <path d={sparkPath(lens.x, lens.y, 44)} fill="currentColor" stroke="none" />
        </g>
        <circle className="fx-chime-ring" cx={bell.x} cy={bell.y} r="24" strokeWidth="4.5" />
      </>
    );
  }

  const cfg = SCENE_INTERACTIONS['contact-studio'];
  const env = geo.toSvg(cfg.envelope);
  const mug = geo.toSvg(cfg.mugTop);
  const hand = geo.toSvg(cfg.waveHand);
  const cat = geo.toSvg(cfg.waveCat);
  return (
    <>
      <path
        className="fx-mail-trail"
        d={`M${env.x - 16} ${env.y + 8} C ${env.x + 42} ${env.y - 42}, ${env.x + 92} ${env.y - 72}, ${env.x + 148} ${env.y - 96}`}
        strokeWidth="4.5"
        strokeDasharray="12 12"
      />
      <g className="fx-steam" strokeWidth="4.5">
        <path d={`M${mug.x - 12} ${mug.y - 14}c-8 -16 8 -30 0 -48`} pathLength="1" />
        <path className="fx-delay-1" d={`M${mug.x + 12} ${mug.y - 18}c-8 -18 8 -32 0 -52`} pathLength="1" />
      </g>
      <g className="fx-wave-arcs" strokeWidth="4.5">
        <path d={`M${hand.x - 30} ${hand.y - 26}A40 40 0 0 0 ${hand.x - 34} ${hand.y + 24}`} />
        <path className="fx-delay-1" d={`M${hand.x - 52} ${hand.y - 40}A64 64 0 0 0 ${hand.x - 58} ${hand.y + 38}`} />
      </g>
      <circle className="fx-chime-ring" cx={cat.x} cy={cat.y} r="36" strokeWidth="4.5" />
    </>
  );
}

/**
 * Interactive overlay for the four non-hero studio scenes. Each scene has a
 * single focused hotspot button and its own bespoke replayable SVG animation.
 */
export function SceneFxOverlay({
  scene,
  geometry,
  label,
}: {
  scene: SecondaryScene;
  geometry: SceneGeometry;
  label: string;
}) {
  const [plays, setPlays] = useState(0);
  const hotspot = SCENE_INTERACTIONS[scene].hotspot;

  return (
    <>
      <button
        type="button"
        className={`scene-hotspot scene-hotspot-${scene.replace('-studio', '')}`}
        style={boxToStyle(hotspot)}
        aria-label={label}
        data-plays={plays}
        onClick={() => setPlays((n) => n + 1)}
      />
      <svg
        key={plays}
        className={`scene-fx scene-fx-${scene.replace('-studio', '')}${plays > 0 ? ' is-playing' : ''}`}
        viewBox={geometry.viewBox}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {plays > 0 && renderSceneSvg(scene, geometry)}
      </svg>
      {scene === 'contact-studio' && <FlyingProp play={plays} />}
    </>
  );
}
