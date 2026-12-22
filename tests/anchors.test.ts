import { describe, expect, it } from 'vitest';
import { STAGES } from '../src/journey/stages';
import { anchorFor } from '../src/scenes/anchors';
import { STEPS } from '../src/scenes/steps';
import type { SceneId } from '../src/content/registry';
import { TERM_BY_ID } from '../src/content/registry';

describe('маршрути камери', () => {
  it('кожен етап подорожі має власний ракурс', () => {
    for (const s of STAGES) expect(s.anchor ?? anchorFor(s.scene, s.term), s.id).toBeTruthy();
  });
  it('кожен крок екскурсії має термін і ракурс', () => {
    for (const [scene, steps] of Object.entries(STEPS)) for (const s of steps) {
      if (s.term) expect(TERM_BY_ID[s.term], `${scene}: ${s.term}`).toBeTruthy();
      if (scene !== 'atlas' && scene !== 'generate') expect(s.anchor ?? anchorFor(scene as SceneId, s.term!), `${scene}: ${s.title}`).toBeTruthy();
    }
  });
});
