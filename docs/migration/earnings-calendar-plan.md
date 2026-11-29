# Earnings Calendar

The dashboard offers **Trading Tools → Earnings Calendar** at `/earnings` for the two configured Trading Workspace review accounts during the production pilot. Month shows the full calendar grid and opens any covered date in Day view. Week shows seven days and can span two months. Week and Day show the ticker, fiscal period, market timing, and EPS and revenue estimates and actuals when Finnhub supplies them.

## Provider access

The configured Finnhub account returned HTTP 200 for these windows on November 29, 2026 UTC.

| Requested period | Entries | Entries with an EPS or revenue actual |
| --- | ---: | ---: |
| November 21–28 | 220 | 65 |
| November 29–December 28 | 401 | 0 |
| December 1–31 | 395 | 0 |
| January 1–31 | 785 | 0 |
| October 1–31 | 84, all dated October 30 | 52 |

The calendar displays the observed 30-day history window, the current Eastern month, and the next two calendar months. Upcoming dates can change. The browser refreshes visible calendar data every two minutes, and the private company-data gateway shares a two-minute cache and the existing Finnhub rate-limit lane. Finnhub's publication delay was not measured. [Finnhub Earnings Calendar API](https://finnhub.io/docs/api/earnings-calendar)

## Verification and release state

- Eight focused tests cover date boundaries, normalized provider results, route authentication and input, navigation, and the automatic refresh of reported actuals.
- The isolated gateway smoke test exercises authorization, date bounds, normalizing a zero EPS actual, and sharing one upstream request across concurrent reads.
- The Chromium fixture covers the three calendar views at desktop, mobile portrait, and mobile landscape sizes, including horizontal scroll reach for earnings figures. Focused lint and TypeScript checks passed.
- The local release candidate adds only Earnings Calendar files and focused edits to navigation and the gateway. Production delivery requires the updated VPS gateway and the corresponding Railway application release.
