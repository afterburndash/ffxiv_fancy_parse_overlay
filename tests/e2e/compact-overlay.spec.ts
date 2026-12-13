import { expect, test } from '@playwright/test';

test.describe('compact overlay', () => {
  test('renders a small transparent overlay for the game window', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 520, height: 700 });
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    const panel = page.getByTestId('compact-overlay');
    await expect(panel).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'The Gilded Crucible' }),
    ).toBeVisible();
    await expect(page.getByText('Aria Voss')).toBeVisible();
    await expect(page.getByText('Sim').first()).toBeVisible();

    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll('.ol-job-icon')].map(
            (image) => (image as HTMLImageElement).naturalWidth > 0,
          ),
        ),
      )
      .toEqual(Array(8).fill(true));

    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    // In overlay mode the panel fills the resizable OverlayPlugin viewport.
    expect(box?.width).toBeGreaterThanOrEqual(500);
    expect(box?.height).toBeGreaterThanOrEqual(680);

    const panelStyles = await panel.evaluate((element) => {
      const styles = getComputedStyle(element);
      return {
        borderWidth: styles.borderTopWidth,
        backgroundImage: styles.backgroundImage,
        borderRadius: styles.borderTopLeftRadius,
      };
    });
    expect(panelStyles.borderWidth).toBe('1px');
    expect(panelStyles.backgroundImage).toContain('linear-gradient');
    expect(panelStyles.borderRadius).not.toBe('0px');

    const bodyBackground = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor,
    );
    expect(bodyBackground).toBe('rgba(0, 0, 0, 0)');
  });

  test('keeps names and max-hit text above bars with the same white shadow', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    // The simulation source loads on demand, so wait for the first row.
    await page.locator('.ol-row').first().waitFor();

    const styles = await page.evaluate(() => {
      const row = document.querySelector('.ol-row');
      const pick = (selector: string) => {
        const element = row?.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const computed = getComputedStyle(element);
        return {
          color: computed.color,
          textShadow: computed.textShadow,
          position: computed.position,
        };
      };
      return {
        metric: pick('.ol-metric'),
        name: pick('.ol-player-name'),
        nameWrap: pick('.ol-player'),
        maxHit: pick('.ol-maxhit'),
        maxHitName: pick('.ol-maxhit-name'),
      };
    });

    expect(styles.metric?.textShadow).not.toBe('none');
    expect(styles.name?.color).toBe('rgb(255, 255, 255)');
    expect(styles.name?.textShadow).toBe(styles.metric?.textShadow);
    expect(styles.maxHitName?.color).toBe('rgb(255, 255, 255)');
    expect(styles.maxHitName?.textShadow).toBe(styles.metric?.textShadow);
    expect(styles.nameWrap?.position).toBe('relative');
    expect(styles.maxHit?.position).toBe('relative');
  });

  test('uses readable medium text sizing and compact job icons', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    // The simulation source loads on demand, so wait for the first row.
    await page.locator('.ol-row').first().waitFor();
    await page.evaluate(() => {
      document.documentElement.dataset.textSize = 'medium';
    });

    const styles = await page.evaluate(() => {
      const row = document.querySelector('.ol-row') as HTMLElement;
      const header = document.querySelector('.ol-columns') as HTMLElement;
      const measure = (selector: string) => {
        const element = row.querySelector<HTMLElement>(selector);
        return element ? getComputedStyle(element).fontSize : null;
      };
      const icon = row.querySelector<HTMLImageElement>('.ol-job-icon') as HTMLImageElement;
      const iconStyles = getComputedStyle(icon);

      return {
        headerColor: getComputedStyle(header).color,
        headerSize: getComputedStyle(header).fontSize,
        dpctSize: measure('.ol-dpct'),
        dpsSize: measure('.ol-dps'),
        iconWidth: icon.getBoundingClientRect().width,
        iconBorder: iconStyles.borderTopWidth,
        iconBackground: iconStyles.backgroundColor,
      };
    });

    expect(styles.headerColor).toBe('rgb(255, 255, 255)');
    expect(parseFloat(styles.headerSize)).toBeGreaterThan(10);
    expect(parseFloat(styles.dpctSize ?? '0')).toBeGreaterThanOrEqual(12);
    expect(parseFloat(styles.dpsSize ?? '0')).toBeGreaterThan(
      parseFloat(styles.dpctSize ?? '0'),
    );
    expect(styles.iconWidth).toBeLessThanOrEqual(22);
    expect(styles.iconBorder).toBe('0px');
    expect(styles.iconBackground).toBe('rgba(0, 0, 0, 0)');
  });

  test('changes compact columns from the overlay settings sheet', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    await expect(page.locator('.ol-row .ol-dpct')).toHaveCount(8);
    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Overlay settings' }),
    ).toBeVisible();

    await page.getByRole('switch', { name: 'Damage share' }).click();
    await page.getByRole('button', { name: 'Close panel' }).click();

    await expect(page.locator('.ol-row .ol-dpct')).toHaveCount(0);
    await expect(page.getByText('Aria Voss')).toBeVisible();
  });

  test('splits the overlay between a slim ladder and the DPS chart', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 760, height: 520 });
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    await page.locator('.ol-row').first().waitFor();
    await expect(page.locator('.ol-row .ol-ch')).toHaveCount(8);

    await page.getByRole('button', { name: 'Split with DPS chart' }).click();

    const split = page.getByTestId('compact-split');
    await expect(split).toBeVisible();
    // Only job icon, name and DPS remain.
    await expect(page.locator('.ol-row .ol-ch')).toHaveCount(0);
    await expect(page.locator('.ol-row .ol-maxhit')).toHaveCount(0);
    await expect(page.locator('.ol-split-list .ol-job-icon')).toHaveCount(8);
    await expect(page.locator('.ol-split-list .ol-dps')).toHaveCount(8);
    // Default name style abbreviates to first name + last initial.
    await expect(page.getByText('Aria V.')).toBeVisible();

    // Chart controls mirror the dashboard's and persist.
    const metric = page.getByRole('group', { name: 'DPS trend metric' });
    await expect(metric.getByRole('button', { name: 'Show personal DPS' }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('group', { name: 'Raid DPS chart scope' }),
    ).toHaveCount(0);
    await metric.getByRole('button', { name: 'Show raid DPS' }).click();
    await expect(
      page.getByRole('group', { name: 'Raid DPS chart scope' }),
    ).toBeVisible();
    await page
      .getByRole('group', { name: 'DPS trend calculation' })
      .getByRole('button', { name: 'Show rolling current DPS' })
      .click();

    // The chart renders once the simulation has produced history.
    await expect(
      page.locator('.ol-trend-canvas canvas').first(),
    ).toBeVisible({ timeout: 20_000 });

    const sizes = await page.evaluate(() => {
      const list = document
        .querySelector('.ol-split-list')
        ?.getBoundingClientRect();
      const plot = document
        .querySelector('.ol-trend-plot')
        ?.getBoundingClientRect();
      return { list: list?.width ?? 0, plot: plot?.width ?? 0 };
    });
    expect(sizes.list).toBeGreaterThan(120);
    expect(sizes.plot).toBeGreaterThan(200);

    await page.reload();
    await page.locator('.ol-split-list .ol-row').first().waitFor();
    await expect(
      page
        .getByRole('group', { name: 'DPS trend metric' })
        .getByRole('button', { name: 'Show raid DPS' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Show full stat table' }).click();
    await expect(page.locator('.ol-row .ol-ch')).toHaveCount(8);
  });

  test('changes split view name style from the settings sheet', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    await page.getByRole('button', { name: 'Split with DPS chart' }).click();
    await page.locator('.ol-split-list .ol-row').first().waitFor();

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page
      .getByRole('button', { name: 'Show name initials in split view' })
      .click();
    await page.getByRole('button', { name: 'Close panel' }).click();
    await expect(page.locator('.ol-split-list .ol-player-name').first())
      .toHaveText('AV');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page.getByRole('button', { name: 'Hide names in split view' }).click();
    await page.getByRole('button', { name: 'Close panel' }).click();
    await expect(page.locator('.ol-split-list .ol-player-name')).toHaveCount(0);
    await expect(page.locator('.ol-split-list.is-nameless')).toBeVisible();
  });

  test('shows a preview backdrop outside OverlayPlugin', async ({ page }) => {
    await page.goto('/overlay.html?mode=simulation');

    await expect(page.getByText('Compact overlay preview')).toBeVisible();
    await expect(page.getByText(/Use overlay\.html as the/)).toBeVisible();

    const previewBackground = await page
      .locator('.overlay-preview')
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(previewBackground).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('changes the simulation scenario with a CEF-friendly button list', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    const drill = page.getByRole('button', {
      name: /Comparison Drill/,
    });
    await drill.click();
    await expect(drill).toHaveAttribute('aria-pressed', 'true');
  });

  test('changes font and text size from overlay settings', async ({ page }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page.getByRole('button', { name: 'Consolas' }).click();
    await page.getByRole('button', { name: 'Extra large overlay text' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-font', 'consolas');
    await expect(page.locator('html')).toHaveAttribute(
      'data-text-size',
      'xlarge',
    );
  });

  test('centers metric columns and changes row density', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    // The simulation source loads on demand, so wait for the first row.
    await page.locator('.ol-row').first().waitFor();

    const alignment = await page.evaluate(() => {
      const align = (selector: string): string => {
        const element = document.querySelector<HTMLElement>(selector);
        return element ? getComputedStyle(element).textAlign : '';
      };

      return {
        name: align('.ol-column-name'),
        share: align('.ol-column-dpct'),
        maxHit: align('.ol-column-maxhit'),
        deaths: align('.ol-column-deaths'),
      };
    });

    expect(alignment.name).toBe('left');
    // Metric text is centered within fixed-width tracks (c36b645).
    expect(alignment.share).toBe('center');
    expect(alignment.maxHit).toBe('center');
    expect(alignment.deaths).toBe('center');

    const compactHeight = await page
      .locator('.ol-row')
      .first()
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).height));

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page.getByRole('button', { name: 'Roomy row density' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-density', 'roomy');

    const roomyHeight = await page
      .locator('.ol-row')
      .first()
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).height));

    expect(roomyHeight).toBeGreaterThan(compactHeight);
  });

  test('adjusts panel, bar, and chrome opacity', async ({ page }) => {
    await page.goto('/overlay.html?mode=simulation&overlay=1');
    await page.getByRole('button', { name: 'Overlay settings' }).click();

    const setRange = async (label: string, value: string) => {
      await page.getByLabel(label).evaluate((element, next) => {
        const input = element as HTMLInputElement;
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        )?.set;
        setter?.call(input, next);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }, value);
    };

    await setRange('Background opacity', '20');
    await setRange('Damage bar opacity', '100');
    await setRange('Header and footer opacity', '50');

    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.style.getPropertyValue('--ol-bg-opacity'),
        ),
      )
      .toBe('0.2');
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.style.getPropertyValue(
            '--ol-chrome-opacity',
          ),
        ),
      )
      // Header/footer opacity maps 1:1 to the slider (no 0.55 scale since c36b645).
      .toBe('0.5');

    await page.getByRole('button', { name: 'Close panel' }).click();
    const bar = page.locator('.ol-row-bar').first();
    await expect(bar).toHaveCSS('opacity', '1');
    const barBackground = await bar.evaluate(
      (element) => (element as HTMLElement).style.background,
    );
    expect(barBackground).toContain('rgba(65, 100, 205, 0.0');
    expect(barBackground).toContain('rgb(65, 100, 205)');
  });

  test('opens the dashboard in the system browser from CEF', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.OverlayPluginApi = { ready: true };
      const calls: unknown[] = [];
      (window as unknown as { __calls: unknown[] }).__calls = calls;
      window.callOverlayHandler = (message) => {
        calls.push(message);
        return Promise.resolve({});
      };
    });
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page.getByRole('button', { name: 'Open dashboard in browser' }).click();
    await expect(
      page.getByRole('button', { name: 'Opened in your browser' }),
    ).toBeVisible();
    const calls = await page.evaluate(
      () => (window as unknown as { __calls: unknown[] }).__calls,
    );
    expect(calls).toContainEqual({
      call: 'openWebsiteWithWS',
      url: expect.stringMatching(/\/index\.html$/),
    });
  });

  test('copies the dashboard URL when CEF cannot open a browser', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.OverlayPluginApi = { ready: true };
    });
    await page.goto('/overlay.html?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    await page.getByRole('button', { name: 'Open dashboard in browser' }).click();
    await expect(
      page.getByRole('button', { name: 'Could not open — URL copied' }),
    ).toBeVisible();
    await expect(page.locator('.ol-dashboard-url')).toHaveValue(
      /index\.html\?mode=simulation/,
    );
  });

  test('syncs theme changes between the dashboard and overlay windows', async ({
    page,
    context,
  }) => {
    await page.goto('/?mode=simulation&overlay=1');
    const overlayPage = await context.newPage();
    await overlayPage.goto('/overlay.html?mode=simulation&overlay=1');

    await expect(
      overlayPage.getByRole('heading', { name: 'The Gilded Crucible' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Open settings' }).click();
    await page.getByRole('button', { name: /Nebula/ }).click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nebula');
    await expect(overlayPage.locator('html')).toHaveAttribute(
      'data-theme',
      'nebula',
    );
  });
});
