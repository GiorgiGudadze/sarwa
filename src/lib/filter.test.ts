import { describe, expect, it } from 'vitest'
import { STOCKS } from '@/test/fixtures'
import { filterStocks } from './filter'

const symbols = (...args: Parameters<typeof filterStocks>) =>
  filterStocks(...args).map((stock) => stock.symbol)

describe('filterStocks', () => {
  it('matches the query against symbol and name, ignoring case and outer spaces', () => {
    expect(symbols(STOCKS, { query: ' tsl ', sort: 'symbol' })).toEqual(['TSLA'])
    expect(symbols(STOCKS, { query: 'APPLE', sort: 'symbol' })).toEqual(['AAPL'])
    expect(symbols(STOCKS, { query: 'inc', sort: 'symbol' })).toEqual(['AAPL', 'TSLA'])
  })

  it('keeps only the given symbols when asked', () => {
    expect(symbols(STOCKS, { query: '', onlySymbols: ['TSLA', 'AAPL'], sort: 'symbol' })).toEqual([
      'AAPL',
      'TSLA',
    ])
    expect(symbols(STOCKS, { query: '', onlySymbols: [], sort: 'symbol' })).toEqual([])
  })

  it('sorts by day change in either direction', () => {
    expect(symbols(STOCKS, { query: '', sort: 'gainers' })).toEqual(['TSLA', 'AAPL', 'MSFT'])
    expect(symbols(STOCKS, { query: '', sort: 'losers' })).toEqual(['MSFT', 'AAPL', 'TSLA'])
  })

  it('does not reorder the array it was given', () => {
    const input = [...STOCKS].reverse()
    filterStocks(input, { query: '', sort: 'symbol' })
    expect(input.map((stock) => stock.symbol)).toEqual(['TSLA', 'MSFT', 'AAPL'])
  })
})
