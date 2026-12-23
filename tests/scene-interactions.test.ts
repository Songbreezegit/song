import { describe, expect, it } from 'vitest';
import {
  boxToStyle,
  getSceneGeometry,
  SCENE_INTERACTIONS,
  type NormalizedBox,
  type NormalizedPoint,
} from '../src/data/sceneInteractions';
import zhHome from '../src/locales/zh/home.json';
import zhWork from '../src/locales/zh/work.json';
import zhNotes from '../src/locales/zh/notes.json';
import zhAbout from '../src/locales/zh/about.json';
import zhContact from '../src/locales/zh/contact.json';
import enHome from '../src/locales/en/home.json';
import enWork from '../src/locales/en/work.json';
import enNotes from '../src/locales/en/notes.json';
import enAbout from '../src/locales/en/about.json';
import enContact from '../src/locales/en/contact.json';
import jaHome from '../src/locales/ja/home.json';
import jaWork from '../src/locales/ja/work.json';
import jaNotes from '../src/locales/ja/notes.json';
import jaAbout from '../src/locales/ja/about.json';
import jaContact from '../src/locales/ja/contact.json';

function expectValidBox(box: NormalizedBox, name: string) {
  expect(box.left, `${name}.left`).toBeGreaterThanOrEqual(0);
  expect(box.top, `${name}.top`).toBeGreaterThanOrEqual(0);
  expect(box.width, `${name}.width`).toBeGreaterThan(0);
  expect(box.height, `${name}.height`).toBeGreaterThan(0);
  expect(box.left + box.width, `${name}.right`).toBeLessThanOrEqual(1);
  expect(box.top + box.height, `${name}.bottom`).toBeLessThanOrEqual(1);
}

function expectValidPoint(point: NormalizedPoint, name: string) {
  expect(point.x, `${name}.x`).toBeGreaterThanOrEqual(0);
  expect(point.x, `${name}.x`).toBeLessThanOrEqual(1);
  expect(point.y, `${name}.y`).toBeGreaterThanOrEqual(0);
  expect(point.y, `${name}.y`).toBeLessThanOrEqual(1);
}

function boxesOverlap(a: NormalizedBox, b: NormalizedBox) {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

describe('scene interaction coordinates', () => {
  it('keeps hero paper-airplane and petting-cat hitboxes inside bounds and non-overlapping', () => {
    const hero = SCENE_INTERACTIONS['hero-studio'];
    expectValidBox(hero.planeHotspot, 'hero.planeHotspot');
    expectValidBox(hero.catHotspot, 'hero.catHotspot');
    expect(boxesOverlap(hero.planeHotspot, hero.catHotspot)).toBe(false);

    expectValidPoint(hero.orbitCenter, 'hero.orbitCenter');
    expectValidPoint(hero.orbitFar, 'hero.orbitFar');
    expectValidPoint(hero.catRipple, 'hero.catRipple');
    expectValidPoint(hero.planeLaunch, 'hero.planeLaunch');
    expectValidPoint(hero.planeTarget, 'hero.planeTarget');
    expectValidPoint(hero.heartsAnchor, 'hero.heartsAnchor');
    expectValidPoint(hero.napAnchor, 'hero.napAnchor');
    hero.sparks.forEach((spark, i) => expectValidPoint(spark, `hero.sparks[${i}]`));
  });

  it('keeps all secondary scene hitboxes and anchor points normalized inside [0, 1]', () => {
    const work = SCENE_INTERACTIONS['work-studio'];
    expectValidBox(work.hotspot, 'work.hotspot');
    expectValidPoint(work.stylusTip, 'work.stylusTip');
    expectValidPoint(work.cardTop, 'work.cardTop');
    expectValidPoint(work.cardRight, 'work.cardRight');

    const notes = SCENE_INTERACTIONS['notes-studio'];
    expectValidBox(notes.hotspot, 'notes.hotspot');
    expectValidPoint(notes.notebookOrigin, 'notes.notebookOrigin');
    expectValidPoint(notes.sleepCat, 'notes.sleepCat');
    expect(notes.notebookOrigin.y).toBeGreaterThan(notes.sleepCat.y);

    const about = SCENE_INTERACTIONS['about-studio'];
    expectValidBox(about.hotspot, 'about.hotspot');
    expectValidPoint(about.rearWheel, 'about.rearWheel');
    expectValidPoint(about.frontWheel, 'about.frontWheel');
    expectValidPoint(about.cameraLens, 'about.cameraLens');
    expectValidPoint(about.breezeAnchor, 'about.breezeAnchor');
    expectValidPoint(about.basketBell, 'about.basketBell');
    expect(about.rearWheel.r).toBeGreaterThan(0);
    expect(about.frontWheel.r).toBeGreaterThan(0);

    const contact = SCENE_INTERACTIONS['contact-studio'];
    expectValidBox(contact.hotspot, 'contact.hotspot');
    expectValidPoint(contact.envelope, 'contact.envelope');
    expectValidPoint(contact.mugTop, 'contact.mugTop');
    expectValidPoint(contact.waveHand, 'contact.waveHand');
    expectValidPoint(contact.waveCat, 'contact.waveCat');
  });

  it('preserves actual image aspect ratios for 1:1, 4:3, and arbitrary frames', () => {
    const square = getSceneGeometry(1024, 1024);
    expect(square.viewBox).toBe('0 0 1000 1000');
    expect(square.aspectRatio).toBe('1024 / 1024');
    expect(square.toSvg({ x: 0.5, y: 0.5 })).toEqual({ x: 500, y: 500 });
    expect(square.toSvgRadius(0.1)).toBe(100);

    const landscape = getSceneGeometry(1152, 864);
    expect(landscape.viewBox).toBe('0 0 1000 750');
    expect(landscape.aspectRatio).toBe('1152 / 864');
    expect(landscape.toSvg({ x: 0.5, y: 0.5 })).toEqual({ x: 500, y: 375 });
    expect(landscape.toSvgRadius(0.1)).toBe(100);

    const wide = getSceneGeometry(1600, 1000);
    expect(wide.viewBox).toBe('0 0 1000 625');
    expect(wide.toSvg({ x: 0.25, y: 0.8 })).toEqual({ x: 250, y: 500 });

    expect(boxToStyle({ left: 0.6, top: 0.25, width: 0.2, height: 0.3 })).toEqual({
      left: '60.00%',
      top: '25.00%',
      width: '20.00%',
      height: '30.00%',
    });
  });

  it('defines accessible localized labels for all five interactive scenes across zh, en, and ja', () => {
    const locales = [
      { lang: 'zh', home: zhHome, work: zhWork, notes: zhNotes, about: zhAbout, contact: zhContact },
      { lang: 'en', home: enHome, work: enWork, notes: enNotes, about: enAbout, contact: enContact },
      { lang: 'ja', home: jaHome, work: jaWork, notes: jaNotes, about: jaAbout, contact: jaContact },
    ];
    for (const locale of locales) {
      expect(locale.home.hero.launchPlane.trim(), `${locale.lang}.hero.launchPlane`).not.toBe('');
      expect(locale.home.hero.petCat.trim(), `${locale.lang}.hero.petCat`).not.toBe('');
      expect(locale.work.interactLabel.trim(), `${locale.lang}.work.interactLabel`).not.toBe('');
      expect(locale.notes.interactLabel.trim(), `${locale.lang}.notes.interactLabel`).not.toBe('');
      expect(locale.about.interactLabel.trim(), `${locale.lang}.about.interactLabel`).not.toBe('');
      expect(locale.contact.interactLabel.trim(), `${locale.lang}.contact.interactLabel`).not.toBe('');
    }
  });
});
