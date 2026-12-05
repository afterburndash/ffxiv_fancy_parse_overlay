import { expect, test } from '@playwright/test';

test.describe('simulation smoke test', () => {
  test('renders a clearly labelled synthetic encounter', async ({ page }) => {
    await page.goto('/?mode=simulation&overlay=1');

    await expect(
      page.getByRole('heading', { name: 'The Gilded Crucible' }),
    ).toBeVisible();
    await expect(page.getByText('Simulation').first()).toBeVisible();
    await expect(page.getByText('Synthetic encounter')).toBeVisible();
    await expect(page.getByText('Party performance')).toBeVisible();
    await expect(page.getByText('Aria Voss').first()).toBeVisible();
    await expect(page.getByText('Local player')).toBeVisible();

    // The simulation emits a snapshot per simulated second. After a few
    // seconds, the duration must move off 00:00 without user interaction.
    await expect(page.getByText('00:03', { exact: true })).toBeVisible({
      timeout: 8_000,
    });

    await expect(page.getByText('In combat')).toBeVisible();
  });

  test('opens settings and switches themes', async ({ page }) => {
    await page.goto('/?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Open settings' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Settings' }),
    ).toBeVisible();

    await page.getByRole('button', { name: /Nebula/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nebula');

    await page.getByRole('button', { name: 'Close panel' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  });

  test('opens diagnostics and reports simulation transport', async ({ page }) => {
    await page.goto('/?mode=simulation&overlay=1');

    await page.getByRole('button', { name: 'Open diagnostics' }).click();
    const dialog = page.getByRole('dialog', { name: 'Diagnostics' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('simulation', { exact: true }).first()).toBeVisible();
    await expect(dialog.getByText('Event counters')).toBeVisible();
    await expect(dialog.getByText('Latest raw CombatData')).toBeVisible();
  });

  test('shows a death recap for the simulated party death', async ({ page }) => {
    await page.clock.install();
    await page.goto('/?mode=simulation&overlay=1');
    // The raid scenario scripts a party death at 2:45.
    await expect(page.getByText('00:01', { exact: true }).first()).toBeVisible();
    await page.clock.runFor(170_000);

    await page.getByRole('button', { name: 'Open diagnostics' }).click();
    const recap = page.getByRole('region', { name: 'Death recap' });
    await expect(recap.getByText('Nyx Ardent')).toBeVisible();
    await expect(recap.getByText('killed by The Gilded Warden')).toBeVisible();
    await expect(recap.getByText('−120,000')).toBeVisible();
  });

  test('marks deaths, raid buffs and boss casts on the DPS trend', async ({ page }) => {
    await page.clock.install();
    await page.goto('/?mode=simulation&overlay=1');
    await expect(page.getByText('00:01', { exact: true }).first()).toBeVisible();
    await page.clock.runFor(170_000);

    const markers = page.getByText(/^Timeline markers:/);
    await expect(markers).toContainText('Nyx Ardent died');
    await expect(markers).toContainText('Battle Litany · ');
    await expect(markers).toContainText('Gilded');
  });

  test('shows status uptime for the local player', async ({ page }) => {
    await page.clock.install();
    await page.goto('/?mode=simulation&overlay=1');
    await expect(page.getByText('00:01', { exact: true }).first()).toBeVisible();
    await page.clock.runFor(60_000);

    await page.getByRole('button', { name: 'Open diagnostics' }).click();
    const uptime = page.getByRole('region', { name: 'Status uptime' });
    await expect(uptime.getByText('Aria Voss', { exact: false }).first()).toBeVisible();
    await expect(uptime.getByText('Battle Litany').first()).toBeVisible();
  });
});

