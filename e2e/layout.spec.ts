import { test, expect } from '@playwright/test'

for (const width of [320, 360, 768, 1280, 1440]) {
  test(`responsive screens, touch targets and role access at ${width}px`, async ({ browser }) => {
    const problems: string[] = []
    const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.on('pageerror', (e) => problems.push(e.message))
    const root = process.env.QA_DIR || 'docs/qa'
    await page.setViewportSize({ width, height: width <= 360 ? 800 : 920 })
    let role = ''
    for (const [name, url, as] of [
      ['landing', '/', ''],
      ['dashboard', '/dashboard', 'hr'],
      ['workflows', '/workflows', 'hr'],
      ['documents', '/documents', 'hr'],
      ['support', '/support', 'hr'],
      ['models', '/models', 'hr'],
      ['desk', '/onboarding', 'hr'],
      ['grid', '/people?view=grid', 'hr'],
      ['profile', '/people/59729', 'hr'],
      ['case', '/cases/59729', 'hr'],
      ['approval', '/inbox?id=59729', 'hr'],
      ['assistant', '/dashboard', 'hr'],
      ['settings', '/settings', 'hr'],
      ['impact', '/impact', 'hr'],
      ['employee', '/me', 'joiner'],
      ['manager', '/team', 'manager'],
      ['IT', '/tasks', 'it'],
      ['admin', '/tasks', 'admin'],
      ['finance', '/inbox', 'finance'],
      ['reviewer', '/inbox', 'reviewer'],
    ]) {
      if (as && role !== as) {
        const response = await page.request.post('/api/demo', { data: { role: as } })
        expect(response.ok()).toBeTruthy()
        role = as
      }
      await page.goto(url)
      await page.locator(as ? '.content h1' : '.hero h1').waitFor({ timeout: 4000 })
      if (name === 'assistant') await page.getByLabel('Ask VNORA', { exact: true }).tap()
      if (name === 'assistant' || name === 'approval') await page.locator('.modal').waitFor()
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            'body,.app,.modal-body, .panel, .content,.profile-work,.identity, .hero, .chat, .role-stack,.people-grid, .bar',
          ),
        )
          .filter((el) => el.scrollWidth > el.clientWidth + 3)
          .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
      )
      if (overflow.length) problems.push(`${name} ${width}: ${JSON.stringify(overflow)}`)
      if (
        width === 360 ||
        width === 768 ||
        width === 1280 ||
        (width === 320 && name === 'landing') ||
        (width === 1440 && name === 'landing')
      ) {
        await page.screenshot({
          path: `${root}/layout/${name}-${width}.png`,
          fullPage: name === 'landing',
          animations: 'disabled',
        })
      }
    }
    await context.close()
    expect(problems).toEqual([])
  })
}

test('200% text enlargement and long names reflow in the HR queue', async ({ page }) => {
  await page.request.post('/api/demo', { data: { role: 'hr' } })
  await page.goto('/dashboard')
  await page.locator('.queue').first().waitFor()
  await page.evaluate(async () => {
    await document.fonts.ready
    document.querySelector('.queue strong')!.textContent = 'Ananya Prakash Devendran Subramanian'
    const sizes = Array.from(document.querySelectorAll<HTMLElement>('.content, .content *')).map(
      (node) => [node, parseFloat(getComputedStyle(node).fontSize)] as const,
    )
    for (const [node, size] of sizes) node.style.fontSize = `${size * 2}px`
  })
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 850 })
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll('body,.panel,.queue'))
        .filter((el) => el.scrollWidth > el.clientWidth + 3)
        .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
    )
    expect.soft(overflow, `${width}px`).toEqual([])
    await page.screenshot({ path: `${process.env.QA_DIR || 'docs/qa'}/layout/zoom-${width}.png` })
  }
})
