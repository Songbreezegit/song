import { expect, test, type Page } from '@playwright/test';

const offlineOrigin = 'http://127.0.0.1:5175';
const viewports = [
  { width: 1920, height: 1080 }, { width: 1600, height: 900 },
  { width: 1440, height: 900 }, { width: 1280, height: 800 },
  { width: 820, height: 1180 }, { width: 768, height: 1024 },
  { width: 390, height: 844 }, { width: 375, height: 667 }, { width: 320, height: 568 },
];
const layoutSelectors = [
  '.brand', '.header-actions', '.hero-copy', '.hero-person', '.cta',
  '#home', '#work', '#notes', '#about', '.about-bio', '.about-meta-pills', '#contact', '.site-footer', '.not-found-content',
];

async function layout(page: Page) {
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => [selector,
    Array.from(document.querySelectorAll(selector), element => {
      const rect = element.getBoundingClientRect();
      return [rect.x, rect.y + scrollY, rect.width, rect.height].map(value => Math.round(value * 100) / 100);
    }),
  ])), layoutSelectors);
}

async function settle(page: Page) {
  await expect(page.locator('.site-loader')).toHaveCount(0);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, image => {
      image.loading = 'eager';
      return image.decode().catch(() => {});
    }));
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

for (const viewport of viewports) {
  for (const language of ['zh', 'en', 'ja'] as const) {
    test(`${language} ${viewport.width}x${viewport.height} preserves geometry and renders a readable charcoal palette`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
      await page.addInitScript(() => {
        sessionStorage.setItem('song-isle-intro', 'seen');
        localStorage.setItem('song_theme', 'light');
      });

      for (const route of ['home', '404']) {
        await page.goto(`${offlineOrigin}/${language}/${route === 'home' ? '' : 'theme-test-404'}`);
        await settle(page);
        const lightLayout = await layout(page);
        const sections = route === 'home' ? ['home', 'work', 'notes', 'about', 'contact', 'footer'] : ['404'];

        for (const theme of ['light', 'dark'] as const) {
          if (theme === 'dark') {
            await page.evaluate(() => window.scrollTo(0, 0));
            await settle(page);
            await page.locator('.header-actions > button.icon-button').first().click();
            await expect(page.locator('html')).toHaveClass(/dark/);
            await settle(page);
            expect(await layout(page)).toEqual(lightLayout);

            const audit = await page.evaluate(() => {
              const rgb = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
              const luminance = (color: number[]) => color.map(value => {
                const channel = value / 255;
                return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
              }).reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0);
              const contrast = (a: string, b: string) => {
                const values = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x);
                return (values[0] + .05) / (values[1] + .05);
              };
              const root = getComputedStyle(document.documentElement);
              const resolveToken = (name: string) => {
                const sample = document.createElement('span');
                sample.style.color = `var(${name})`;
                document.body.append(sample);
                const color = getComputedStyle(sample).color;
                sample.remove();
                return color;
              };
              const sectionColors = ['--bg-page-base', '--bg-home', '--bg-work', '--bg-notes', '--bg-about', '--bg-contact', '--bg-footer'].map(resolveToken);
              const backgrounds = [...sectionColors, resolveToken('--surface-white'), resolveToken('--surface-subtle')];
              const accentColors = ['--accent', '--accent-rose'].map(resolveToken);
              const hue = (color: string) => {
                const [r, g, b] = rgb(color).map(v => v / 255);
                const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
                if (d === 0) return 0;
                const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
                return h * 60;
              };
              const primary = getComputedStyle(document.querySelector('.cta')!);
              const secondary = document.querySelector('.cta-secondary');
              const secondaryStyle = secondary ? getComputedStyle(secondary) : null;
              const unfilteredElements = Array.from(document.querySelectorAll('.hero-person, .hero-person .sketch-img, .work-illustration .sketch-img, .notes-illustration .sketch-img, .about-illustration .sketch-img, .contact-illustration .sketch-img, .brand img, .loader-mark > img:first-child'));
              const activeIllustrations = Array.from(document.querySelectorAll('.hero-person .sketch-img-dark, .work-illustration .sketch-img-dark, .notes-illustration .sketch-img-dark, .about-illustration .sketch-img-dark, .contact-illustration .sketch-img-dark')) as HTMLImageElement[];
              const hiddenLightIllustrations = Array.from(document.querySelectorAll('.hero-person .sketch-img-light, .work-illustration .sketch-img-light, .notes-illustration .sketch-img-light, .about-illustration .sketch-img-light, .contact-illustration .sketch-img-light'));
              const sketchWrappers = Array.from(document.querySelectorAll('.hero-art, .hero-person, .work-illustration, .notes-illustration, .about-illustration, .contact-illustration, .sketch-figure'));
              const framelessSections = Array.from(document.querySelectorAll('.hero-copy, .about-bio, .about-now, .about-build, .about-life, .about-details, .contact-console, .footer-inner, .not-found-content'));
              const cornerAlphas = activeIllustrations.map(img => {
                if (!img.complete || !img.naturalWidth || !img.naturalHeight) return [-1, -1, -1, -1];
                const canvas = document.createElement('canvas');
                canvas.width = 16;
                canvas.height = 16;
                const ctx = canvas.getContext('2d');
                if (!ctx) return [-1, -1, -1, -1];
                ctx.drawImage(img, 0, 0, 16, 16);
                const coords = [[0, 0], [15, 0], [0, 15], [15, 15]];
                return coords.map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3]);
              });
              return {
                overflow: document.documentElement.scrollWidth > innerWidth,
                clockCount: document.querySelectorAll('.studio-clock-card, .studio-clock-dial-svg').length,
                primaryContrast: contrast(primary.color, primary.backgroundColor),
                primaryLightness: luminance(rgb(primary.backgroundColor)),
                secondaryContrast: secondaryStyle ? contrast(secondaryStyle.color, secondaryStyle.backgroundColor) : null,
                textContrast: backgrounds.map(background => contrast(resolveToken('--muted'), background)),
                headingContrast: sectionColors.map(background => contrast(root.color, background)),
                sectionChroma: sectionColors.map(color => Math.max(...rgb(color)) - Math.min(...rgb(color))),
                sectionLightness: sectionColors.map(color => luminance(rgb(color))),
                accentHues: accentColors.map(hue),
                globalFilters: Array.from(document.querySelectorAll('html, body, #root, main'), element => getComputedStyle(element).filter),
                unfilteredFilters: unfilteredElements.map(element => getComputedStyle(element).filter),
                illustrationBackgroundImages: activeIllustrations.map(element => getComputedStyle(element).backgroundImage),
                activeIllustrationDisplays: activeIllustrations.map(element => getComputedStyle(element).display),
                hiddenLightDisplays: hiddenLightIllustrations.map(element => getComputedStyle(element).display),
                illustrationCornerAlphas: cornerAlphas,
                sketchWrapperStyles: sketchWrappers.map(element => {
                  const s = getComputedStyle(element);
                  return { bg: s.backgroundColor, border: s.borderTopWidth, shadow: s.boxShadow, radius: s.borderRadius };
                }),
                framelessSectionStyles: framelessSections.map(element => {
                  const s = getComputedStyle(element);
                  return { bg: s.backgroundColor, shadow: s.boxShadow };
                }),
                logoMask: getComputedStyle(document.querySelector('.brand')!, '::before').maskImage,
              };
            });
            expect(audit.overflow).toBe(false);
            expect(audit.clockCount).toBe(0);
            expect(audit.primaryContrast).toBeGreaterThan(7);
            expect(audit.primaryLightness).toBeGreaterThan(.8);
            expect(audit.primaryLightness).toBeLessThan(.95);
            if (audit.secondaryContrast !== null) expect(audit.secondaryContrast).toBeGreaterThan(7);
            for (const contrast of audit.textContrast) expect(contrast).toBeGreaterThanOrEqual(4.5);
            for (const contrast of audit.headingContrast) expect(contrast).toBeGreaterThan(7);
            for (const chroma of audit.sectionChroma) expect(chroma).toBeLessThanOrEqual(6);
            for (const lightness of audit.sectionLightness) {
              expect(lightness).toBeGreaterThan(.005);
              expect(lightness).toBeLessThan(.02);
            }
            for (const accentHue of audit.accentHues) {
              expect(accentHue < 55 || accentHue > 175).toBe(true); // no yellow-green/green/teal
              expect(accentHue < 185 || accentHue > 330).toBe(true); // no sky-blue/purple
            }
            expect(audit.globalFilters.every(filter => filter === 'none')).toBe(true);
            expect(audit.unfilteredFilters.every(filter => filter === 'none')).toBe(true);
            expect(audit.illustrationBackgroundImages.every(bg => bg === 'none')).toBe(true);
            if (route === 'home') {
              expect(audit.activeIllustrationDisplays).toHaveLength(5);
              expect(audit.activeIllustrationDisplays.every(d => d === 'block')).toBe(true);
              expect(audit.hiddenLightDisplays.every(d => d === 'none')).toBe(true);
              expect(audit.illustrationCornerAlphas.every(corners => corners.every(alpha => alpha === 0))).toBe(true);
            }
            expect(audit.sketchWrapperStyles.every(s => s.bg === 'rgba(0, 0, 0, 0)' && s.border === '0px' && s.shadow === 'none' && s.radius === '0px')).toBe(true);
            expect(audit.framelessSectionStyles.every(s => s.bg === 'rgba(0, 0, 0, 0)' && s.shadow === 'none')).toBe(true);
            expect(audit.logoMask).toContain('home-logo-wordmark.webp');
            await info.attach(`${route}-palette-audit`, { body: JSON.stringify(audit, null, 2), contentType: 'application/json' });
          }

          if (route === 'home') {
            // A clipped grid can hide an overflowing translated label without increasing the page width.
            for (const selector of ['.about-open-top', '.about-bio', '.about-meta-pills']) {
              const overflow = await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth);
              expect(overflow, `${language} ${theme} ${selector} exceeds its container`).toBeLessThanOrEqual(1);
            }
          }

          for (const section of sections) {
            await page.evaluate(section => {
              const element = document.querySelector<HTMLElement>(section === 'footer' ? '.site-footer' : section === '404' ? '.not-found-page' : `#${section}`)!;
              window.scrollTo(0, section === 'home' || section === '404' ? 0 : element.offsetTop - document.querySelector<HTMLElement>('.site-header')!.offsetHeight);
            }, section);
            await settle(page);
            const screenshot = await page.screenshot({ path: info.outputPath(`${theme}-${section}.png`), animations: 'disabled' });
            await info.attach(`${theme}-${section}`, { body: screenshot, contentType: 'image/png' });
          }
        }
      }
      expect(errors).toEqual([]);
    });
  }
}
