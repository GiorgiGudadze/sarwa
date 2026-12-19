import { expect, type Page, test } from '@playwright/test'

const list = (page: Page) => page.getByRole('complementary', { name: 'Stocks' })
const stockPage = (page: Page) => page.getByRole('main')
/** The segments are labels over visually hidden radios, so a user clicks the label. */
const period = (page: Page, name: string) =>
  stockPage(page)
    .locator('label')
    .filter({ hasText: new RegExp(`^${name}$`) })

test('prices in the list update live', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('banner').getByText('Live')).toBeVisible()

  const firstRows = list(page).getByRole('listitem')
  await expect(firstRows.first()).toBeVisible()
  const before = await firstRows.evaluateAll((rows) =>
    rows.slice(0, 8).map((row) => row.textContent),
  )

  // At least one of the first eight rows shows a new price within a few seconds.
  await expect
    .poll(
      async () => {
        const now = await firstRows.evaluateAll((rows) =>
          rows.slice(0, 8).map((row) => row.textContent),
        )
        return now.some((text, index) => text !== before[index])
      },
      { timeout: 15_000 },
    )
    .toBe(true)
})

test('open a stock, read its chart across periods, and follow the live price', async ({ page }) => {
  await page.goto('/')
  await list(page).getByRole('link', { name: /NVDA/ }).click()
  // Park the pointer: on a narrow screen the chart renders where the click
  // landed, and a pointer resting on it would count as hovering a past point.
  await page.mouse.move(0, 0)

  await expect(page).toHaveURL(/\/stocks\/NVDA$/)
  await expect(stockPage(page).getByRole('heading', { name: 'NVDA' })).toBeVisible()
  await expect(stockPage(page).locator('canvas').first()).toBeVisible()
  await expect(stockPage(page).getByText('past day')).toBeVisible()

  const headline = stockPage(page)
    .locator('p')
    .filter({ hasText: /^\$[\d,]+\.\d\d$/ })
    .first()
  const before = await headline.textContent()
  await expect(headline).not.toHaveText(before ?? '', { timeout: 15_000 })

  await period(page, '1Y').click()
  await expect(page).toHaveURL(/\/stocks\/NVDA\?range=1Y$/)
  await expect(stockPage(page).getByText('past year')).toBeVisible()
  await expect(stockPage(page).getByRole('img', { name: /NVDA price, past year/ })).toBeVisible()
})

test('pick a custom time range, step back through time, and return to live', async ({ page }) => {
  await page.goto('/stocks/MSFT')
  await page.mouse.move(0, 0)
  await expect(stockPage(page).locator('canvas').first()).toBeVisible()

  await stockPage(page).getByRole('button', { name: 'Custom time range' }).click()
  const picker = page.getByRole('dialog', { name: 'Time range' })
  await picker.getByRole('searchbox', { name: 'Search quick ranges' }).fill('15m')
  await picker.getByRole('button', { name: 'Last 15 minutes' }).click()
  // The emulated pointer stays where it clicked, over the chart once the panel closes.
  await page.mouse.move(0, 0)

  await expect(picker).toBeHidden()
  await expect(page).toHaveURL(/\/stocks\/MSFT\?from=now-15m&to=now$/)
  await expect(stockPage(page).getByText('past 15 minutes')).toBeVisible()
  await expect(
    stockPage(page).getByRole('img', { name: /MSFT price, past 15 minutes: from \$/ }),
  ).toBeVisible()

  await stockPage(page).getByRole('button', { name: 'Time range: Last 15 minutes' }).click()
  await picker.getByRole('button', { name: 'Move earlier' }).click()
  await expect(page).toHaveURL(/\?from=\d+&to=\d+$/)
  await expect(picker.getByRole('textbox', { name: 'To' })).toHaveValue(/^\d{4}-\d\d-\d\d /)
  await expect(
    stockPage(page).getByRole('img', { name: /MSFT price, .+ – .+: from \$/ }),
  ).toBeVisible()

  await picker.getByRole('button', { name: 'Move later' }).click()
  await expect(page).toHaveURL(/\?from=now-15m&to=now$/)
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(
    stockPage(page).getByRole('button', { name: 'Time range: Last 15 minutes' }),
  ).toBeFocused()
})

test('drag across the chart to zoom in, Back to undo, double-click to zoom out', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'On touch a drag scrubs prices; the picker covers this')
  await page.goto('/stocks/AAPL?range=1W')
  const canvas = stockPage(page).locator('canvas').first()
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('The chart is not on screen')
  const y = box.y + box.height / 2

  await page.mouse.move(box.x + box.width * 0.3, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.45, y, { steps: 5 })
  // The band names the span while dragging.
  await expect(
    stockPage(page).getByText(/^[A-Z][a-z]{2} \d+, .+ – [A-Z][a-z]{2} \d+, .+$/),
  ).toBeVisible()
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 5 })
  await page.mouse.up()
  await page.mouse.move(0, 0)

  await expect(page).toHaveURL(/\/stocks\/AAPL\?from=\d+&to=\d+$/)
  const zoomed = new URL(page.url()).searchParams
  const span = Number(zoomed.get('to')) - Number(zoomed.get('from'))
  // About 30% of a week, snapped to points.
  expect(span / (7 * 24 * 3_600_000)).toBeGreaterThan(0.2)
  expect(span / (7 * 24 * 3_600_000)).toBeLessThan(0.4)
  await expect(stockPage(page).getByRole('button', { name: /^Time range: .+ – .+$/ })).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL(/\?range=1W$/)

  // A plain click is not a drag: nothing changes.
  // The chart stacks several canvases, so click by position rather than on one of them.
  await page.mouse.click(box.x + box.width * 0.5, y)
  await expect(page).toHaveURL(/\?range=1W$/)

  await page.mouse.dblclick(box.x + box.width * 0.5, y)
  await expect(page).toHaveURL(/\?from=now-2w&to=now$/)
})

test('a window relative to now keeps moving: "last 5 minutes" stays five minutes', async ({
  page,
}) => {
  const windows: { from: number; to: number }[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (!url.pathname.endsWith('/history')) return
    windows.push({
      from: Number(url.searchParams.get('from')),
      to: Number(url.searchParams.get('to')),
    })
  })
  await page.goto('/stocks/AAPL?from=now-5m&to=now')
  await expect(stockPage(page).locator('canvas').first()).toBeVisible()
  await expect(stockPage(page).getByText('past 5 minutes')).toBeVisible()

  // Fetched again as time passes, each time for the five minutes up to then.
  await expect.poll(() => windows.length, { timeout: 30_000 }).toBeGreaterThanOrEqual(3)
  const first = windows[0]
  const last = windows.at(-1)
  if (!first || !last) throw new Error('No history request was seen')
  expect(last.from).toBeGreaterThan(first.from)
  expect(last.to - last.from).toBe(5 * 60_000)
})

test('a failed detail request says so and can be retried, with the rest of the page intact', async ({
  page,
}) => {
  let failing = true
  await page.route('**/api/stocks/MSFT', (route) =>
    failing
      ? route.fulfill({ status: 500, json: { error: { code: 'internal', message: 'boom' } } })
      : route.continue(),
  )
  await page.goto('/stocks/MSFT')

  await expect(stockPage(page).getByRole('heading', { name: 'MSFT' })).toBeVisible()
  await expect(stockPage(page).locator('canvas').first()).toBeVisible()
  // After the client's own retries.
  await expect(stockPage(page).getByRole('alert')).toContainText(
    "Couldn't load the 52-week range and market cap.",
    { timeout: 15_000 },
  )

  failing = false
  await stockPage(page).getByRole('button', { name: 'Try again' }).click()
  await expect(stockPage(page).getByRole('alert')).toBeHidden()
  await expect(stockPage(page).getByText('Market cap').locator('..')).toContainText('$')
})

test('a deep link opens the right stock and period, including symbols with a dot', async ({
  page,
}) => {
  await page.goto('/stocks/BRK.B?range=5Y')

  await expect(stockPage(page).getByRole('heading', { name: 'BRK.B' })).toBeVisible()
  await expect(stockPage(page).getByRole('radio', { name: '5Y' })).toBeChecked()
  await expect(stockPage(page).getByText('past 5 years')).toBeVisible()
  await expect(stockPage(page).locator('canvas').first()).toBeVisible()
})

test('an unknown symbol gets a helpful page, not a crash', async ({ page }) => {
  await page.goto('/stocks/NOPE')
  await expect(stockPage(page).getByText("We don't list “NOPE”")).toBeVisible()
})

test('a starred stock appears in the watchlist and survives a reload', async ({ page }) => {
  await page.goto('/')
  await list(page).getByRole('button', { name: 'Add AMZN to watchlist' }).click()
  await list(page).getByText('Watchlist (1)').click()

  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(list(page).getByRole('link', { name: /AMZN/ })).toBeVisible()

  await page.reload()
  await expect(list(page).getByText('Watchlist (1)')).toBeVisible()

  // The star reads the same on the stock's own page.
  await list(page).getByRole('link', { name: /AMZN/ }).click()
  await expect(
    stockPage(page).getByRole('button', { name: 'Remove AMZN from watchlist' }),
  ).toBeVisible()
})

test('on a phone, the list and the stock are separate screens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wide screens show both side by side')
  await page.goto('/')
  await expect(stockPage(page)).toBeHidden()

  await list(page).getByRole('link', { name: /TSLA/ }).click()
  await expect(list(page)).toBeHidden()
  await expect(stockPage(page).getByRole('heading', { name: 'TSLA' })).toBeVisible()

  await stockPage(page).getByRole('link', { name: 'All stocks' }).click()
  await expect(list(page)).toBeVisible()
})

test('on a wide screen, the stock list can be dragged wider and keeps its width', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'On a phone the list fills the screen')
  await page.goto('/stocks/AAPL')
  const handle = page.getByRole('separator', { name: 'Resize stock list' })
  const widthOf = async () => (await list(page).boundingBox())?.width ?? 0
  expect(await widthOf()).toBeCloseTo(400, 0)

  const box = await handle.boundingBox()
  if (!box) throw new Error('The resize handle is not on screen')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 5 })
  await page.mouse.move(x + 120, y, { steps: 5 })
  await page.mouse.up()
  expect(await widthOf()).toBeCloseTo(520, 0)
  // Dragging must not select the text it passes over.
  expect(await page.evaluate('String(getSelection())')).toBe('')

  // The width is saved, so a reload keeps it.
  await page.reload()
  await expect(handle).toHaveAttribute('aria-valuenow', '520')
  expect(await widthOf()).toBeCloseTo(520, 0)

  await handle.dblclick()
  expect(await widthOf()).toBeCloseTo(400, 0)
})
