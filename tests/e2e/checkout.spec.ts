import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../../support/fixtures';

test('[REQ-LOGIN] a locked account gets a clear message @smoke', async ({ shop }) => {
  await shop.signIn('locked');
  await expect(shop.error).toHaveText('Account locked');
});

test('[REQ-LOGIN] a wrong password is rejected', async ({ shop }) => {
  await shop.signIn('alice', 'wrong');
  await expect(shop.error).toHaveText('Invalid credentials');
});

test('[REQ-CHECKOUT] a customer orders several products @smoke', async ({ shop }) => {
  await shop.signIn('alice');
  await shop.expectSignedIn();
  await expect(shop.placeOrder).toBeDisabled();
  await shop.add('Brake pads');
  await shop.add('Oil filter');
  await shop.add('Oil filter');
  await expect(shop.total).toHaveText('74.90');
  await shop.placeOrder.click();
  await expect(shop.status).toHaveText('Order confirmed: 74.90 USD');
});

test('[REQ-STOCK] an out-of-stock product cannot be added', async ({ shop }) => {
  await shop.signIn('alice');
  await expect(shop.outOfStock('Battery 70Ah')).toBeDisabled();
});

test('[REQ-A11Y] login and shop screens have no WCAG A/AA violation', async ({ page, shop, browserName }) => {
  test.skip(browserName === 'firefox', 'axe-core crashes the Playwright Firefox page (16/16 local runs); covered on Chromium and WebKit');
  const scan = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => v.id);
  expect(await scan()).toEqual([]);
  await shop.signIn('alice');
  await shop.expectSignedIn();
  expect(await scan()).toEqual([]);
});
