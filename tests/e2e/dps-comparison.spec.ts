import { expect, test } from '@playwright/test';

test.describe('pull comparison trend', () => {
  test('keeps prior pulls as grey comparison lines and toggles metrics', async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.goto('/?mode=simulation&overlay=1');

    // Switch to the short comparison scenario so a pull finishes quickly.
    await page.getByRole('button', { name: 'Open settings' }).click();
    await page
      .getByLabel('Scenario')
      .selectOption('gilded-crucible-comparison-drill');
    await page.getByRole('button', { name: 'Close panel' }).click();

    // 0:45 at 8x completes in roughly six seconds; the automatic restart then
    // provides a second pull to compare against.
    await page
      .getByRole('button', { name: 'Set simulation speed to 8 times' })
      .click();

    await expect(page.getByText('1 prior')).toBeVisible({ timeout: 25_000 });
    await expect(
      page.getByText(/Grey lines are earlier pulls of this encounter/),
    ).toBeVisible();

    const personalToggle = page.getByRole('button', {
      name: 'Show personal DPS',
    });
    const raidToggle = page.getByRole('button', { name: 'Show raid DPS' });

    await expect(personalToggle).toHaveAttribute('aria-pressed', 'true');
    await raidToggle.click();
    await expect(raidToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(personalToggle).toHaveAttribute('aria-pressed', 'false');

    const currentToggle = page.getByRole('button', {
      name: 'Show rolling current DPS',
    });
    await currentToggle.click();
    await expect(currentToggle).toHaveAttribute('aria-pressed', 'true');

    const membersToggle = page.getByRole('button', {
      name: 'Show individual party member DPS',
    });
    await expect(membersToggle).toBeVisible();
    await membersToggle.click();
    await expect(membersToggle).toHaveAttribute('aria-pressed', 'true');
  });

  test('keeps the hover tooltip open across live data updates', async ({
    page,
  }) => {
    await page.goto('/?mode=simulation&overlay=1');
    const chart = page.getByRole('img', { name: /view across the current/ });
    await expect(chart.locator('canvas')).toBeVisible({ timeout: 15_000 });

    const box = await chart.boundingBox();
    if (!box) throw new Error('chart has no bounding box');
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);

    const tooltip = chart.getByText(/Personal DPS · Total ·/);
    await expect(tooltip).toBeVisible();
    // Simulation pushes a snapshot every second; the tooltip must survive several.
    await page.waitForTimeout(3_500);
    await expect(tooltip).toBeVisible();
  });
});
