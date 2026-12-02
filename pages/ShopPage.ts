import { expect, type Locator, type Page } from '@playwright/test';

export class ShopPage {
  readonly error: Locator;
  readonly total: Locator;
  readonly status: Locator;
  readonly placeOrder: Locator;

  constructor(private readonly page: Page) {
    this.error = page.getByRole('alert');
    this.total = page.locator('#total');
    this.status = page.locator('#status');
    this.placeOrder = page.getByRole('button', { name: 'Place order' });
  }

  async goto() {
    await this.page.goto('/');
  }

  async signIn(username: string, password = `demo-${username}`) {
    await this.page.getByLabel('Username').fill(username);
    await this.page.getByLabel('Password').fill(password);
    await this.page.getByRole('button', { name: 'Sign in' }).click();
  }

  async expectSignedIn() {
    await expect(this.page.getByRole('heading', { name: 'Products' })).toBeVisible();
  }

  async add(product: string) {
    await this.page.getByRole('button', { name: `Add ${product}` }).click();
  }

  outOfStock(product: string) {
    return this.page.getByRole('button', { name: `Out of stock: ${product}` });
  }
}
