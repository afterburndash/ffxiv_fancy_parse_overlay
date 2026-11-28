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
});
