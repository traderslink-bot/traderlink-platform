const exchanges = ["AMEX", "NASDAQ", "NYSE"];
const ticker = /^[A-Z][A-Z0-9.-]{0,15}$/u;
const day = /^20\d\d-\d\d-\d\d$/u;
const officialHosts = new Set(["www.nasdaq.com", "nasdaqtrader.com", "www.nasdaqtrader.com", "www.nyse.com"]);

export function openSharedCompanyListings(db, transaction) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shared_company_listing_snapshots (
      observed_at TEXT PRIMARY KEY, trading_date TEXT NOT NULL, scanner_upload TEXT NOT NULL, listing_evidence TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS shared_company_listings (
      exchange TEXT NOT NULL, symbol TEXT NOT NULL, name TEXT, market_cap REAL, security_type TEXT,
      first_observed TEXT NOT NULL, last_observed TEXT NOT NULL, state TEXT NOT NULL, sector TEXT,
      PRIMARY KEY(exchange,symbol)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS shared_company_listing_symbol ON shared_company_listings(symbol);
    CREATE TABLE IF NOT EXISTS shared_arca_etfs (
      symbol TEXT PRIMARY KEY, name TEXT NOT NULL, source_date TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS shared_company_listing_events (
      exchange TEXT NOT NULL, symbol TEXT NOT NULL, event TEXT NOT NULL, observed_at TEXT NOT NULL,
      related_exchange TEXT, related_symbol TEXT, effective_date TEXT, source_url TEXT,
      PRIMARY KEY(exchange,symbol,event,observed_at)
    ) STRICT;
  `);
  if (!db.prepare("PRAGMA table_info(shared_company_listings)").all().some(column => column.name === "sector")) {
    db.exec("ALTER TABLE shared_company_listings ADD COLUMN sector TEXT");
  }
  if (!db.prepare("PRAGMA table_info(shared_company_listing_snapshots)").all().some(column => column.name === "listing_evidence")) {
    db.exec("ALTER TABLE shared_company_listing_snapshots ADD COLUMN listing_evidence TEXT");
  }
  db.exec("CREATE INDEX IF NOT EXISTS shared_company_listing_snapshot_date ON shared_company_listing_snapshots(trading_date, observed_at)");
  const datedUpload = db.prepare("SELECT scanner_upload FROM shared_company_listing_snapshots WHERE trading_date <= ? ORDER BY trading_date DESC, observed_at DESC LIMIT 1");
  const sectors = db.prepare("SELECT DISTINCT sector FROM shared_company_listings WHERE state='listed' AND sector IS NOT NULL ORDER BY sector COLLATE NOCASE");
  const listingIdentity = db.prepare("SELECT symbol, name, exchange, sector FROM shared_company_listings WHERE symbol=? AND state='listed'");
  const newest = db.prepare("SELECT * FROM shared_company_listing_snapshots ORDER BY observed_at DESC LIMIT 1");
  const saveSnapshot = db.prepare("INSERT INTO shared_company_listing_snapshots (observed_at,trading_date,scanner_upload,listing_evidence) VALUES (?,?,?,?)");
  const pruneEvidence = db.prepare("UPDATE shared_company_listing_snapshots SET listing_evidence=NULL WHERE observed_at=?");
  const catalog = db.prepare("SELECT * FROM shared_company_listings ORDER BY exchange,symbol");
  const current = db.prepare("SELECT * FROM shared_company_listings WHERE exchange=? AND symbol=?");
  const saveListing = db.prepare(`
    INSERT INTO shared_company_listings (exchange,symbol,name,market_cap,security_type,first_observed,last_observed,state,sector)
    VALUES (?,?,?,?,?,?,?,'listed',?)
    ON CONFLICT(exchange,symbol) DO UPDATE SET name=excluded.name, market_cap=excluded.market_cap,
      security_type=excluded.security_type,last_observed=excluded.last_observed,state='listed',sector=excluded.sector
  `);
  const arcaState = db.prepare("SELECT count(*) AS count, max(source_date) AS source_date FROM shared_arca_etfs");
  const clearArca = db.prepare("DELETE FROM shared_arca_etfs");
  const saveArca = db.prepare("INSERT INTO shared_arca_etfs VALUES (?,?,?)");
  const search = db.prepare(`
    WITH searchable AS (
      SELECT symbol, name, exchange, security_type AS securityType
      FROM shared_company_listings s WHERE state='listed'
        AND NOT EXISTS (SELECT 1 FROM shared_arca_etfs a WHERE a.symbol=s.symbol)
      UNION ALL
      SELECT a.symbol, a.name, 'ARCA', 'ETF' FROM shared_arca_etfs a
    )
    SELECT symbol, name, exchange, securityType FROM searchable
    WHERE symbol LIKE ?1 ESCAPE '!' OR name LIKE ?2 ESCAPE '!'
    ORDER BY CASE WHEN symbol = ?3 COLLATE NOCASE THEN 0 WHEN symbol LIKE ?1 ESCAPE '!' THEN 1
                  WHEN name = ?3 COLLATE NOCASE THEN 2 WHEN name LIKE ?1 ESCAPE '!' THEN 3 ELSE 4 END, symbol, exchange
    LIMIT 20
  `);
  const setState = db.prepare("UPDATE shared_company_listings SET state=? WHERE exchange=? AND symbol=?");
  const event = db.prepare("INSERT OR IGNORE INTO shared_company_listing_events VALUES (?,?,?,?,?,?,?,?)");
  return {
    publish(snapshot, upload, arcaEtfs) {
      if (snapshot.source !== "https://api.nasdaq.com/api/screener/stocks" ||
          snapshot.currency !== "USD" || !day.test(snapshot.tradingDate) ||
          !Number.isFinite(Date.parse(snapshot.observedAtUtc)) ||
          upload?.tradingDate !== snapshot.tradingDate || upload.metadata?.completeness_status !== "complete" ||
          !Array.isArray(snapshot.coverage) || snapshot.coverage.length !== exchanges.length ||
          !Array.isArray(snapshot.listings)) throw Error("Invalid shared listing snapshot");
      const bySymbol = new Map();
      const byExchange = new Map(exchanges.map(exchange => [exchange, 0]));
      for (const row of snapshot.listings) {
        if (!ticker.test(row.symbol) || !byExchange.has(row.exchange) || bySymbol.has(row.symbol)) {
          throw Error("Conflicting shared listings");
        }
        bySymbol.set(row.symbol, row);
        byExchange.set(row.exchange, byExchange.get(row.exchange) + 1);
      }
      if (new Set(snapshot.coverage.map(item => item.exchange)).size !== exchanges.length ||
          snapshot.coverage.some(item => item.status !== "complete" || !byExchange.get(item.exchange) ||
            byExchange.get(item.exchange) !== item.received - item.invalid)) throw Error("Incomplete exchange listing snapshot");
      return transaction(() => {
        const latest = newest.get();
        if (latest && (latest.observed_at >= snapshot.observedAtUtc || latest.trading_date > snapshot.tradingDate)) return false;
        const saved = catalog.all();
        for (const exchange of exchanges) {
          const priorCount = saved.filter(row => row.exchange === exchange && row.state === "listed").length;
          if (priorCount >= 100 && byExchange.get(exchange) < priorCount * 0.8) {
            throw Error("Exchange population declined unexpectedly");
          }
        }
        for (const previous of saved) {
          if (previous.state !== "listed") continue;
          const next = bySymbol.get(previous.symbol);
          if (next?.exchange === previous.exchange) continue;
          setState.run(next ? "transfer-observed" : "unconfirmed", previous.exchange, previous.symbol);
          event.run(previous.exchange, previous.symbol, next ? "transfer-observed" : "unconfirmed",
            snapshot.observedAtUtc, next?.exchange ?? null, next?.symbol ?? null, null, null);
        }
        for (const row of bySymbol.values()) {
          const previous = current.get(row.exchange, row.symbol);
          saveListing.run(row.exchange, row.symbol, row.name, row.marketCapUsd, row.securityType,
            snapshot.observedAtUtc, snapshot.observedAtUtc, row.sector ?? null);
          if (!previous || previous.state !== "listed") {
            event.run(row.exchange, row.symbol, previous ? "reappeared" : "first-observed",
              snapshot.observedAtUtc, null, null, null, null);
          }
        }
        if (arcaEtfs && day.test(arcaEtfs.sourceDate) && arcaEtfs.sourceDate <= snapshot.tradingDate &&
            Array.isArray(arcaEtfs.listings) && arcaEtfs.listings.length > 0 && arcaEtfs.listings.length <= 10_000) {
          const prior = arcaState.get();
          const symbols = new Set(arcaEtfs.listings.map(row => row?.symbol));
          if ((!prior.source_date || prior.source_date <= arcaEtfs.sourceDate) &&
              arcaEtfs.listings.length >= prior.count * 0.8 && symbols.size === arcaEtfs.listings.length &&
              arcaEtfs.listings.every(row => typeof row?.symbol === "string" && ticker.test(row.symbol) &&
                typeof row.name === "string" && row.name.length <= 300 && row.name.trim())) {
            clearArca.run();
            for (const row of arcaEtfs.listings) saveArca.run(row.symbol, row.name, arcaEtfs.sourceDate);
          }
        }
        const evidence = { ...snapshot, listings: snapshot.listings.filter(row => row.marketCapUsd === null || row.marketCapUsd <= 2_000_000_000) };
        if (latest?.listing_evidence) pruneEvidence.run(latest.observed_at);
        saveSnapshot.run(snapshot.observedAtUtc, snapshot.tradingDate, JSON.stringify(upload), JSON.stringify(evidence));
        return true;
      });
    },
    recordOfficialAction(action, now = new Date()) {
      const { exchange, symbol, kind, effectiveDate = null, pending = false, relatedExchange = null, relatedSymbol = null } = action;
      const url = new URL(action.sourceUrl);
      if (!officialHosts.has(url.hostname) || url.protocol !== "https:" || url.username || url.password ||
          !exchanges.includes(exchange) || !ticker.test(symbol) || (!day.test(effectiveDate) && !(pending && effectiveDate === null)) ||
          !["delisted", "suspended", "symbol-changed", "exchange-transferred"].includes(kind) ||
          (kind === "symbol-changed" && (!ticker.test(relatedSymbol ?? "") || relatedSymbol === symbol)) ||
          (kind === "exchange-transferred" && (!exchanges.includes(relatedExchange) || relatedExchange === exchange))) {
        throw Error("Invalid official listing action");
      }
      return transaction(() => {
        const listing = current.get(exchange, symbol);
        if (!listing) return false;
        const today = new Intl.DateTimeFormat("en-CA", { timeZone:"America/New_York" }).format(now);
        const effective = !pending && effectiveDate <= today;
        event.run(exchange, symbol, effective ? kind : "pending-" + kind,
          now.toISOString(), relatedExchange, relatedSymbol, effectiveDate, url.href);
        // A later observation can refer to a replacement listing with the same ticker.
        if (effective && effectiveDate >= listing.last_observed.slice(0, 10)) setState.run(kind, exchange, symbol);
        return true;
      });
    },
    searchListings(query) {
      const term = query.trim();
      if (!term || term.length > 64 || /[\p{Cc}\p{Cf}]/u.test(term)) return [];
      const escaped = term.replace(/[!%_]/gu, character => "!" + character);
      return search.all(escaped + "%", "%" + escaped + "%", term);
    },
    readIdentity: symbol => listingIdentity.get(symbol) ?? null,
    readSector: symbol => listingIdentity.get(symbol)?.sector ?? null,
    readSectors: () => sectors.all().map(row => row.sector),
    readListings: () => catalog.all(),
    readCompanyRoster() {
      const latest = newest.get();
      if (!latest) throw Error("No validated shared listing snapshot");
      const upload = JSON.parse(latest.scanner_upload);
      return {
        sourceDate: latest.trading_date, acceptedAtUtc: latest.observed_at,
        tickers: upload.csv.trimEnd().split(/\r?\n/u).slice(1).map(row => row.split(",", 1)[0]).sort(),
      };
    },
    readListingEvidence() {
      const evidence = newest.get()?.listing_evidence;
      return evidence ? JSON.parse(evidence) : null;
    },
    readBackgroundRoster() {
      if (!newest.get()) throw Error("No validated shared listing snapshot");
      return catalog.all().filter(row => row.state === "listed" && row.market_cap > 500_000_000 &&
        row.symbol !== "PEWW" && !/(?:^[A-Z0-9]{4}W|[.-]WS)$/u.test(row.symbol)).map(row => row.symbol).sort();
    },
    readScannerUpload(onOrBefore) {
      const latest = onOrBefore ? datedUpload.get(onOrBefore) : newest.get();
      return latest ? JSON.parse(latest.scanner_upload) : null;
    },
  };
}
