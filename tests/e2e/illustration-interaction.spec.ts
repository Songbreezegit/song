import { expect, test, type Locator, type Page } from '@playwright/test';

const local = 'http://127.0.0.1:5175/zh/';

// Landmarks measured on the artwork, independent of the app's hotspot rectangles.
const scenes = [
  { section: 'home', button: '.hero-plane', x: .79, y: .17 },
  { section: 'home', button: '.hero-cat', x: .73, y: .73 },
  { section: 'work', button: '.scene-hotspot-work', x: .50, y: .54 }, // tablet
  { section: 'notes', button: '.scene-hotspot-notes', x: .26, y: .80 }, // notebook
  { section: 'about', button: '.scene-hotspot-about', x: .71, y: .81 }, // front wheel
  { section: 'contact', button: '.scene-hotspot-contact', x: .66, y: .26 }, // envelope
];
type Scene = typeof scenes[number];

async function openStudio(page: Page, theme = 'light') {
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(theme => {
    sessionStorage.setItem('song-isle-intro', 'seen');
    localStorage.setItem('song_theme', theme);
  }, theme);
  await page.goto(local);
  await expect(page.locator('.site-loader')).toHaveCount(0);
}

async function expectPlayback(page: Page, scene: Scene, activate: () => Promise<void>) {
  const effect = page.locator(`#${scene.section} ${scene.button === '.hero-cat' ? '.cat-hearts' : '.scene-fx.is-playing'}`);
  // A delayed animation from the previous click must not count as a replay.
  const previous = await page.evaluateHandle(() => document.getAnimations());
  try {
    await activate();
    await expect(effect).toBeVisible();
    await expect.poll(() => effect.evaluate((el, before) => {
      const animations = el.getAnimations({ subtree: true });
      return animations.some(a => !before.includes(a) && a.playState === 'running');
    }, previous)).toBe(true);
    await expect(page).toHaveURL(local);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  } finally {
    await previous.dispose();
  }
}

test('each illustration plays on click and replays from the keyboard without navigating', async ({ page }) => {
  await openStudio(page);
  for (const scene of scenes) {
    await test.step(scene.button, async () => {
      const button = page.locator(scene.button);
      await expect(button).toHaveAccessibleName(/\S/);
      await expectPlayback(page, scene, () => button.click());
      await expect(button).toBeFocused();
      await expectPlayback(page, scene, () => page.keyboard.press('Enter'));
    });
  }
});

test.describe('touch illustrations', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('tapping the drawn objects plays their effects and swiping over a hotspot scrolls the page', async ({ page }) => {
    await openStudio(page);
    for (const scene of scenes) {
      const image = page.locator(`#${scene.section} .sketch-figure > .sketch-img:visible`);
      await image.evaluate(async (img: HTMLImageElement) => {
        img.scrollIntoView({ block: 'center', behavior: 'instant' });
        await img.decode();
      });
      await page.locator(scene.button).tap({ trial: true });
      // A touch focus change can keep the viewport moving after the button
      // becomes actionable. Sample the drawn landmark only once it settles.
      await expect.poll(() => image.evaluate(async el => {
        const top = el.getBoundingClientRect().top;
        for (let i = 0; i < 4; i++) {
          await new Promise(requestAnimationFrame);
          if (Math.abs(el.getBoundingClientRect().top - top) > .5) return false;
        }
        return true;
      })).toBe(true);
      const { x, y } = await image.evaluate((el, point) => {
        const rect = el.getBoundingClientRect();
        return { x: rect.left + rect.width * point.x, y: rect.top + rect.height * point.y };
      }, scene);
      await expectPlayback(page, scene, () => page.touchscreen.tap(x, y));
    }

    // A trusted touch drag exercises browser panning, including ancestor touch-action rules.
    const hotspot = page.locator('.scene-hotspot-contact');
    const { x, y } = await hotspot.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    const start = await page.evaluate(() => scrollY);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (const distance of [24, 60, 100, 150]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - distance }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 40);
  });
});

for (const theme of ['light', 'dark']) {
  test(`${theme} illustrations stay transparent and still with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openStudio(page, theme);
    for (const scene of scenes) {
      await page.locator(scene.button).click();
      const figure = page.locator(`#${scene.section} .sketch-figure`);
      expect(await figure.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    }

    const images = page.locator('.sketch-figure > .sketch-img:visible');
    await expect(images).toHaveCount(5);
    await expect(page.locator(`.sketch-figure > .sketch-img-${theme}:visible`)).toHaveCount(5);
    const framed = await images.evaluateAll(async elements => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      const ctx = canvas.getContext('2d')!;
      const failures: string[] = [];
      for (const img of elements as HTMLImageElement[]) {
        await img.decode();
        ctx.clearRect(0, 0, 16, 16);
        ctx.drawImage(img, 0, 0, 16, 16);
        const opaqueCorner = [[0, 0], [15, 0], [0, 15], [15, 15]].some(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] !== 0);
        const paintedBox = [img, img.closest('.sketch-figure')!, img.closest('.hero-person, .studio-sketch-open')!].some(el => {
          const css = getComputedStyle(el);
          return css.backgroundColor !== 'rgba(0, 0, 0, 0)' || css.backgroundImage !== 'none'
            || css.boxShadow !== 'none' || css.borderWidth !== '0px';
        });
        if (opaqueCorner || paintedBox) failures.push(img.currentSrc);
      }
      return failures;
    });
    expect(framed).toEqual([]);
  });
}

async function expectAmbientMotion(figure: Locator, running: boolean) {
  await expect(figure).toHaveAttribute('data-running', String(running));
  // A blink or pulsing badge alone must not pass as scene motion.
  await expect.poll(() => figure.locator('span.ambient').evaluateAll(async (roots, shouldRun) => {
    const playing = roots.flatMap(root => root.getAnimations({ subtree: true }))
      .filter((animation): animation is CSSAnimation =>
        animation instanceof CSSAnimation && animation.playState === 'running');
    if (!shouldRun) return playing.length === 0;

    const poses = playing.filter(animation => animation.animationName !== 'ink-blink');
    const before = poses.map(animation => animation.currentTime);
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    return poses.some((animation, i) => animation.playState === 'running'
      && animation.effect?.getComputedTiming().progress != null
      && Number(animation.currentTime) > Number(before[i]));
  }, running)).toBe(true);
}

test('illustrations animate without clicks, pause offscreen and stop when reduced motion is enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openStudio(page);
  const illustrations = ['hero', 'work', 'notes', 'about', 'contact'];
  const figureFor = (name: string) => page.locator(`.sketch-figure[data-scene="${name}-studio"]`);
  const center = (figure: Locator) => figure.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));

  for (const name of illustrations) {
    await test.step(`${name} starts in view and pauses away from it`, async () => {
      const figure = figureFor(name);
      await center(figure);
      await expect(figure).toBeInViewport();
      await expectAmbientMotion(figure, true);

      await center(figureFor(name === 'hero' || name === 'work' ? 'contact' : 'hero'));
      await expect(figure).not.toBeInViewport();
      await expectAmbientMotion(figure, false);
    });
  }

  await expectAmbientMotion(figureFor('hero'), true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const name of illustrations) {
    const figure = figureFor(name);
    await center(figure);
    await expect(figure).toBeInViewport();
    await expectAmbientMotion(figure, false);
    await expect(figure.locator('.sketch-img:visible')).toHaveCSS('clip-path', 'none');
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expectAmbientMotion(figureFor('contact'), true);
  await expect(figureFor('contact').locator('.sketch-img:visible')).not.toHaveCSS('clip-path', 'none');
});
