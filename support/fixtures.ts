import { test as base, type APIRequestContext } from '@playwright/test';
import { ShopPage } from '../pages/ShopPage';

export { expect } from '@playwright/test';

type Fixtures = {
  shop: ShopPage;
  /** Returns an API client authenticated as the given demo user. */
  as: (username: string) => Promise<APIRequestContext>;
};

export const test = base.extend<Fixtures>({
  shop: async ({ page }, use) => {
    const shop = new ShopPage(page);
    await shop.goto();
    await use(shop);
  },
  as: async ({ playwright, baseURL, request }, use) => {
    const contexts: APIRequestContext[] = [];
    await use(async (username) => {
      const login = await request.post('/api/login', { data: { username, password: `demo-${username}` } });
      const { token } = await login.json();
      const context = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { authorization: `Bearer ${token}` } });
      contexts.push(context);
      return context;
    });
    await Promise.all(contexts.map((c) => c.dispose()));
  },
});
