import { useEffect, useMemo, useState } from 'react'
import { tickerData } from './data/tickerData'
import './App.css'

type TradeDirection = 'Long' | 'Short'
type TradeOutcome = 'Win' | 'Loss' | 'Break-even'

interface JournalEntry {
  id: string
  date: string
  symbol: string
  direction: TradeDirection
  entryPrice: string
  exitPrice: string
  size: string
  notes: string
  outcome: TradeOutcome
}

const storageKey = 'trading-journal-entries'

function parseEntries(value: string | null): JournalEntry[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as JournalEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function formatPnL(entry: JournalEntry): string {
  const entryPrice = Number(entry.entryPrice)
  const exitPrice = Number(entry.exitPrice)
  if (Number.isFinite(entryPrice) && Number.isFinite(exitPrice)) {
    const diff = entry.direction === 'Long' ? exitPrice - entryPrice : entryPrice - exitPrice
    return diff === 0 ? '0.00' : diff.toFixed(2)
  }
  return '—'
}

function levenshtein(a: string, b: string): number {
  const matrix = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      )
    }
  }
  return matrix[a.length][b.length]
}

function App() {
  const [entries, setEntries] = useState<JournalEntry[]>(() =>
    parseEntries(localStorage.getItem(storageKey)),
  )
  const [form, setForm] = useState<Partial<JournalEntry>>({
    date: new Date().toISOString().slice(0, 10),
    symbol: '',
    direction: 'Long',
    entryPrice: '',
    exitPrice: '',
    size: '',
    notes: '',
    outcome: 'Win',
  })
  const [search, setSearch] = useState('')

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(entries))
  }, [entries])

  const symbolQuery = form.symbol?.trim().toUpperCase() ?? ''

  const symbolSuggestions = useMemo(() => {
    const query = symbolQuery
    if (!query) return []

    const exactMatch = tickerData.find((ticker) => ticker.symbol === query)
    if (exactMatch) {
      return [exactMatch]
    }

    const bySymbol = tickerData
      .filter((ticker) => ticker.symbol.startsWith(query))
      .slice(0, 5)

    const byName = tickerData
      .filter(
        (ticker) =>
          ticker.name.toUpperCase().includes(query) &&
          !bySymbol.some((match) => match.symbol === ticker.symbol),
      )
      .slice(0, 3)

    if (bySymbol.length || byName.length) {
      return [...bySymbol, ...byName]
    }

    return tickerData
      .map((ticker) => ({
        ...ticker,
        distance: levenshtein(query, ticker.symbol),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5)
  }, [symbolQuery])

  const bestSuggestion = symbolSuggestions[0]

  const matchedTicker = useMemo(
    () => tickerData.find((ticker) => ticker.symbol === symbolQuery),
    [symbolQuery],
  )

  const suggestionMessage = matchedTicker
    ? `${matchedTicker.name} — symbol recognized.`
    : bestSuggestion
    ? `Did you mean ${bestSuggestion.symbol} (${bestSuggestion.name})?`
    : 'Enter a ticker symbol to get suggestions.'

  const filteredEntries = useMemo(() => {
    const lowerSearch = search.trim().toLowerCase()
    if (!lowerSearch) {
      return entries
    }
    return entries.filter((entry) =>
      [entry.symbol, entry.notes, entry.date, entry.direction, entry.outcome]
        .join(' ')
        .toLowerCase()
        .includes(lowerSearch),
    )
  }, [entries, search])

  const totalTrades = entries.length
  const wins = entries.filter((entry) => entry.outcome === 'Win').length
  const losses = entries.filter((entry) => entry.outcome === 'Loss').length
  const winRate = totalTrades ? Math.round((wins / totalTrades) * 100) : 0
  const totalPnL = entries.reduce((sum, entry) => {
    const value = Number(formatPnL(entry))
    return sum + (Number.isFinite(value) ? value : 0)
  }, 0)

  const handleChange = (
    field: keyof JournalEntry,
    value: string,
  ) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const symbol = form.symbol?.trim().toUpperCase() ?? ''
    const date = form.date?.trim() ?? ''
    const direction = form.direction ?? 'Long'
    const entryPrice = form.entryPrice?.trim() ?? ''
    const exitPrice = form.exitPrice?.trim() ?? ''
    const size = form.size?.trim() ?? ''
    const notes = form.notes?.trim() ?? ''
    const outcome = form.outcome ?? 'Win'

    if (!symbol || !date) {
      return
    }

    const newEntry: JournalEntry = {
      id: crypto.randomUUID(),
      date,
      symbol,
      direction,
      entryPrice,
      exitPrice,
      size,
      notes,
      outcome,
    }

    setEntries((current) => [newEntry, ...current])
    setForm({
      date: new Date().toISOString().slice(0, 10),
      symbol: '',
      direction: 'Long',
      entryPrice: '',
      exitPrice: '',
      size: '',
      notes: '',
      outcome: 'Win',
    })
  }

  const handleSymbolBlur = () => {
    const query = symbolQuery
    if (!query || matchedTicker) return
    if (bestSuggestion && bestSuggestion.symbol) {
      const distance = levenshtein(query, bestSuggestion.symbol)
      if (distance <= 2 || bestSuggestion.symbol.startsWith(query)) {
        setForm((current) => ({ ...current, symbol: bestSuggestion.symbol }))
      }
    }
  }

  const handleRemove = (id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id))
  }

  return (
    <main className="app-shell">
      <header className="hero-section">
        <div className="brand-panel">
          <div className="brand-image-row">
            <img
              src="/binghamton-u-white.png"
              alt="Binghamton University logo"
              className="brand-logo"
            />
          </div>
          <p className="eyebrow">Binghamton University</p>
          <h1>Track trades and build a campus-ready portfolio journal.</h1>
          <p className="hero-copy">
            Use the Binghamton-themed journal to capture trades, review performance,
            and get autocomplete guidance from a real ticker database.
          </p>
        </div>
        <div className="summary-panel">
          <div>
            <span>Total trades</span>
            <strong>{totalTrades}</strong>
          </div>
          <div>
            <span>Win rate</span>
            <strong>{winRate}%</strong>
          </div>
          <div>
            <span>Total P/L</span>
            <strong>{totalPnL.toFixed(2)}</strong>
          </div>
          <div>
            <span>Wins / Losses</span>
            <strong>
              {wins} / {losses}
            </strong>
          </div>
        </div>
      </header>

      <section className="content-grid">
        <form className="journal-form" onSubmit={handleSubmit}>
          <h2>New trade entry</h2>

          <div className="field-row">
            <label>
              Date
              <input
                type="date"
                value={form.date}
                onChange={(event) => handleChange('date', event.target.value)}
                required
              />
            </label>
            <label className="symbol-group">
              Symbol
              <input
                type="text"
                value={form.symbol}
                onBlur={handleSymbolBlur}
                onChange={(event) =>
                  handleChange('symbol', event.target.value.toUpperCase())
                }
                placeholder="AAPL, MSFT, TSLA"
                autoComplete="off"
                required
              />
              <div className="symbol-helper">{suggestionMessage}</div>
            </label>
          </div>

          {symbolSuggestions.length > 0 && symbolQuery ? (
            <div className="suggestions-panel">
              <span>Suggestions</span>
              <div className="suggestion-list">
                {symbolSuggestions.map((ticker) => (
                  <button
                    key={ticker.symbol}
                    type="button"
                    className="suggestion-pill"
                    onClick={() =>
                      setForm((current) => ({ ...current, symbol: ticker.symbol }))
                    }
                  >
                    {ticker.symbol} — {ticker.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="field-row">
            <label>
              Direction
              <select
                value={form.direction}
                onChange={(event) =>
                  handleChange('direction', event.target.value as TradeDirection)
                }
              >
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>
            </label>
            <label>
              Outcome
              <select
                value={form.outcome}
                onChange={(event) =>
                  handleChange('outcome', event.target.value as TradeOutcome)
                }
              >
                <option value="Win">Win</option>
                <option value="Loss">Loss</option>
                <option value="Break-even">Break-even</option>
              </select>
            </label>
          </div>

          <div className="field-row">
            <label>
              Entry price
              <input
                type="number"
                step="any"
                value={form.entryPrice}
                onChange={(event) => handleChange('entryPrice', event.target.value)}
                placeholder="0.00"
              />
            </label>
            <label>
              Exit price
              <input
                type="number"
                step="any"
                value={form.exitPrice}
                onChange={(event) => handleChange('exitPrice', event.target.value)}
                placeholder="0.00"
              />
            </label>
          </div>

          <div className="field-row">
            <label>
              Size
              <input
                type="text"
                value={form.size}
                onChange={(event) => handleChange('size', event.target.value)}
                placeholder="Quantity / contract size"
              />
            </label>
          </div>

          <label className="field-fullwidth">
            Notes
            <textarea
              value={form.notes}
              onChange={(event) => handleChange('notes', event.target.value)}
              placeholder="Why you entered the trade, what you observed, and what you learned."
              rows={4}
            />
          </label>

          <button type="submit" className="primary-button">
            Save trade
          </button>
        </form>

        <section className="journal-list">
          <div className="list-header">
            <div>
              <h2>Trade history</h2>
              <p>Search by symbol, direction, outcome, or notes.</p>
            </div>
            <label className="search-field">
              <span className="visually-hidden">Search entries</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search journal"
              />
            </label>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="empty-state">
              <p>No journal entries yet. Add a trade to start tracking your performance.</p>
            </div>
          ) : (
            <div className="entry-grid">
              {filteredEntries.map((entry) => (
                <article key={entry.id} className="entry-card">
                  <div className="entry-meta">
                    <strong>{entry.symbol}</strong>
                    <span>{entry.date}</span>
                    <span>{entry.direction}</span>
                    <span>{entry.outcome}</span>
                  </div>
                  <div className="entry-values">
                    <div>
                      <span>Entry</span>
                      <strong>{entry.entryPrice || '—'}</strong>
                    </div>
                    <div>
                      <span>Exit</span>
                      <strong>{entry.exitPrice || '—'}</strong>
                    </div>
                    <div>
                      <span>P/L</span>
                      <strong>{formatPnL(entry)}</strong>
                    </div>
                    <div>
                      <span>Size</span>
                      <strong>{entry.size || '—'}</strong>
                    </div>
                  </div>
                  <p className="entry-notes">{entry.notes || 'No notes added.'}</p>
                  <button
                    className="link-button"
                    type="button"
                    onClick={() => handleRemove(entry.id)}
                  >
                    Delete entry
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  )
}

export default App
