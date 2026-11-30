import { expect, test } from '@playwright/test';

test.describe('Graphic Realism presentation', () => {
  test('switches instantly, keeps combat state, and persists across reload', async ({
    page,
  }) => {
    await page.goto('/?mode=simulation');

    await expect(page.getByText('Party performance')).toBeVisible();
    // The simulation source loads on demand; wait for its encounter title.
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(
      'Awaiting encounter',
    );
    const encounterTitle = await page
      .getByRole('heading', { level: 1 })
      .innerText();
    expect(encounterTitle).not.toBe('');

    await page.getByRole('button', { name: 'Open settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await expect(settings).toBeVisible();

    await settings
      .getByRole('button', { name: 'Graphic Realism visual presentation' })
      .click();

    await expect(page.locator('html')).toHaveAttribute(
      'data-visual',
      'graphic-realism',
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      encounterTitle,
    );
    await expect(page.locator('.gr-roster')).toBeVisible();
    await expect(page.locator('.gr-telemetry')).toBeVisible();

    await page.getByRole('button', { name: 'Close panel' }).click();

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute(
      'data-visual',
      'graphic-realism',
    );
    await expect(page.locator('.gr-roster')).toBeVisible();

    await page.getByRole('button', { name: 'Open settings' }).click();
    await page
      .getByRole('dialog', { name: 'Settings' })
      .getByRole('button', { name: 'Standard visual presentation' })
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-visual', 'standard');
    await expect(page.getByText('Party performance')).toBeVisible();
    await expect(page.locator('.gr-root')).toHaveCount(0);
  });

  test('offers the same presentation switch on the compact overlay', async ({
    page,
  }) => {
    await page.goto('/overlay.html?mode=simulation');

    await page.getByRole('button', { name: 'Overlay settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Overlay settings' });
    await expect(settings).toBeVisible();

    await settings
      .getByRole('button', { name: 'Graphic Realism visual presentation' })
      .click();

    await expect(page.locator('html')).toHaveAttribute(
      'data-visual',
      'graphic-realism',
    );
    await expect(page.locator('.grc-panel')).toBeVisible();
  });
});
