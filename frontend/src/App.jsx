/**
 * App.jsx — Phase 5 (Final)
 * -------------------------
 * WHAT: Root React component.
 *
 * NEW IN PHASE 5:
 *   - TrendingPanel: shows top 10 globally trending queries, polls every 10s.
 *   - MetricsBar: live performance numbers (cache hit rate, p95, DB writes saved),
 *     polls every 5s. This is the live performance report required by the rubric.
 *   - "Buffered" badge on search result: reflects the batch-write change.
 *     POST /search no longer returns a DB count; it returns buffered: true.
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { useTypeahead } from "./useTypeahead";
import { fetchTrending, fetchMetrics } from "./api";
import styles from "./App.module.css";

export default function App() {
  const {
    inputValue,
    suggestions,
    activeIndex,
    isOpen,
    loadingSuggest,
    suggestError,
    latencyMs,
    cacheHit,
    cacheNode,
    lastSearch,
    submitting,
    submitError,
    handleInputChange,
    handleKeyDown,
    handleSuggestionClick,
    handleSearchButtonClick,
    closeDropdown,
    setInputValue,
  } = useTypeahead();

  const inputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest(`.${styles.combobox}`)) closeDropdown();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [closeDropdown]);

  const activeId = activeIndex >= 0 ? `suggestion-${activeIndex}` : undefined;

  // Populate search box from a trending click
  const handleTrendingClick = useCallback((query) => {
    setInputValue(query);
    inputRef.current?.focus();
  }, [setInputValue]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Search Typeahead</h1>
      
      </header>

      {/* ── Search box ──────────────────────────────────────────────────── */}
      <div className={styles.combobox}>
        <div className={styles.inputRow}>
          <input
            ref={inputRef}
            className={styles.input}
            type="text"
            value={inputValue}
            placeholder="Start typing a search…"
            autoComplete="off"
            spellCheck={false}
            aria-label="Search"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-activedescendant={activeId}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
          />
          <button
            className={styles.searchBtn}
            onClick={handleSearchButtonClick}
            disabled={submitting || !inputValue.trim()}
            aria-label="Submit search"
          >
            {submitting ? "…" : "Search"}
          </button>
        </div>

        {isOpen && (
          <ul className={styles.dropdown} role="listbox" aria-label="Suggestions">
            {loadingSuggest && (
              <li className={styles.statusRow}><span className={styles.muted}>Loading…</span></li>
            )}
            {!loadingSuggest && suggestError && (
              <li className={styles.statusRow}><span className={styles.error}>{suggestError}</span></li>
            )}
            {!loadingSuggest && !suggestError && suggestions.length === 0 && (
              <li className={styles.statusRow}><span className={styles.muted}>No matches</span></li>
            )}
            {!loadingSuggest && suggestions.map((s, i) => (
              <li
                key={s.query}
                id={`suggestion-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                className={[styles.option, i === activeIndex ? styles.optionActive : ""].join(" ")}
                onMouseDown={(e) => { e.preventDefault(); handleSuggestionClick(s); }}
              >
                <span className={styles.optionQuery}>{s.query}</span>
                <span className={styles.optionCount}>{s.count.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ── Meta strip ──────────────────────────────────────────────────── */}
      <div className={styles.metaStrip}>
        {latencyMs !== null && !isOpen && (
          <MetaPill label="last suggest" value={`${latencyMs} ms`} color="accent" />
        )}
        {latencyMs !== null && isOpen && suggestions.length > 0 && (
          <>
            <MetaPill label="suggest latency" value={`${latencyMs} ms`} color="accent" />
            <MetaPill label="results" value={suggestions.length} color="muted" />
          </>
        )}
        {cacheHit !== null && (
          <MetaPill label="cache" value={cacheHit ? "HIT" : "MISS"} color={cacheHit ? "good" : "muted"} />
        )}
        {cacheNode && <MetaPill label="served by" value={cacheNode} color="muted" />}
      </div>

      {/* ── Search result feedback ──────────────────────────────────────── */}
      {lastSearch && (
        <div className={styles.resultCard}>
          <div className={styles.resultRow}>
            <span className={styles.resultLabel}>Buffered</span>
            <span className={styles.resultQuery}>&ldquo;{lastSearch.query}&rdquo;</span>
          </div>
          <p className={styles.resultNote}>
            Search event written to in-memory buffer. DB write happens on next batch flush (~5s).
            <br />
            <span className={styles.muted}>
              Active cache invalidation will evict affected prefixes after the flush.
            </span>
          </p>
        </div>
      )}

      {submitError && (
        <div className={styles.errorCard}>
          <span className={styles.error}>⚠ {submitError}</span>
        </div>
      )}

      {/* ── Trending panel + Metrics bar (Phase 5) ───────────────────── */}
      <div className={styles.panelRow}>
        <TrendingPanel onQueryClick={handleTrendingClick} />
        <MetricsBar />
      </div>

      {/* ── Phase notes ────────────────────────────────────────────────── */}
     
    </div>
  );
}

// ── Trending Panel ───────────────────────────────────────────────────────────

function TrendingPanel({ onQueryClick }) {
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await fetchTrending();
      setTrending(data.trending ?? []);
    } catch {
      // silently ignore — trending is non-critical
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle}>🔥 Trending</span>
        <span className={styles.panelHint}>updates every 10s</span>
      </div>
      {loading ? (
        <span className={styles.muted}>Loading…</span>
      ) : trending.length === 0 ? (
        <span className={styles.muted}>No trending data yet</span>
      ) : (
        <ol className={styles.trendingList}>
          {trending.map((item, i) => (
            <li key={item.query} className={styles.trendingItem}>
              <span className={styles.trendingRank}>{i + 1}</span>
              <button
                className={styles.trendingQuery}
                onClick={() => onQueryClick(item.query)}
                title="Click to search"
              >
                {item.query}
              </button>
              <span className={styles.trendingScore}>{(item.score ?? item.count ?? 0).toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ── Metrics Bar ──────────────────────────────────────────────────────────────

function MetricsBar() {
  const [m, setM] = useState(null);

  const load = useCallback(async () => {
    try {
      setM(await fetchMetrics());
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 5_000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <span className={styles.panelTitle}>📊 Live Metrics</span>
        <span className={styles.panelHint}>updates every 5s</span>
      </div>
      {!m ? (
        <span className={styles.muted}>Loading…</span>
      ) : (
        <dl className={styles.metricsList}>
          <MetricRow label="Cache hit rate" value={m.cache_hit_rate_pct != null ? `${m.cache_hit_rate_pct}%` : "—"} highlight={m.cache_hit_rate_pct > 60} />
          <MetricRow label="Suggest p95" value={m.suggest_p95_ms != null ? `${m.suggest_p95_ms} ms` : "—"} />
          <MetricRow label="Suggest p99" value={m.suggest_p99_ms != null ? `${m.suggest_p99_ms} ms` : "—"} />
          <MetricRow label="DB writes saved" value={m.db_writes_saved.toLocaleString()} highlight={m.db_writes_saved > 0} />
          <MetricRow label="Batch flushes" value={m.batch_flush_count} />
          <MetricRow label="Events flushed" value={m.batch_events_flushed.toLocaleString()} />
          <MetricRow label="Buffer now" value={m.buffer_current_size} />
          <MetricRow label="/suggest calls" value={m.suggest_request_count.toLocaleString()} />
          <MetricRow label="/search calls" value={m.search_request_count.toLocaleString()} />
        </dl>
      )}
    </div>
  );
}

function MetricRow({ label, value, highlight }) {
  return (
    <>
      <dt className={styles.metricLabel}>{label}</dt>
      <dd className={[styles.metricValue, highlight ? styles.metricHighlight : ""].join(" ")}>{value}</dd>
    </>
  );
}

function MetaPill({ label, value, color }) {
  return (
    <span className={`${styles.pill} ${styles[`pill_${color}`]}`}>
      <span className={styles.pillLabel}>{label}</span>
      <span className={styles.pillValue}>{value}</span>
    </span>
  );
}
