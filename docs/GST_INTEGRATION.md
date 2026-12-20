# GST taxpayer lookup – integration route, limits and error handling

## What the requirement says
Real taxpayer data must be fetched **after a human completes the CAPTCHA**, through a **permitted** route.
No CAPTCHA automation or solving services, no reverse-engineering of private endpoints, no unauthorised scraping,
no stored portal credentials / CAPTCHA values / OTPs, and **no mock or manually re-entered data**.

## The honest status of this project
* services.gst.gov.in/services/searchtp is a **human-facing web page**. It does not publish a public API, and
  calling its internal endpoints from our server would be reverse-engineering a private endpoint – so this app does not do that.
* The permitted route is therefore a **licensed / authorised provider** (for example a GST Suvidha Provider or another
  authorised taxpayer-search API) that exposes the CAPTCHA challenge and the search call.
* **I could not verify a specific provider's API or obtain credentials from this development environment, so the
  live lookup has NOT been run against any real GST service.** What is built and tested is everything around it:
  the flow, the provider adapter, response validation, error handling, and persistence.
* **Action for you (do this first – the brief calls it the highest-risk item):** ask the organisers which route they
  permit, obtain credentials, and point the adapter at it (below). Raise it as a blocker if no route is permitted.

Until a provider is configured the API answers `GST_NOT_CONFIGURED`, the sign-up page shows a clear warning and disables
the button. The app never falls back to fake data and never reports success it did not get.

## Flow
```
Browser                         Express API                              Provider
  | GSTIN (validated: format +      |                                         |
  |  state code + check digit) ---->| POST /api/gst/captcha                   |
  |                                 |--- GET {BASE}{CAPTCHA_PATH} ----------->|
  |<-- lookupRef + CAPTCHA image ---|<-- {sessionId, captchaImage} -----------|
  | human types CAPTCHA             |                                         |
  | lookupRef + text -------------->| POST /api/gst/lookup                    |
  |                                 |--- POST {BASE}{SEARCH_PATH} ----------->|
  |                                 |<-- taxpayer JSON -----------------------|
  |                                 | validate + normalise, store             |
  |<-- data, source, fetchedAt -----|   (GstLookup: status=verified)          |
  | review read-only record         |                                         |
  | confirm + owner account ------->| POST /api/auth/register-company         |
  |                                 | Company is built from the STORED lookup |
```
Key design points
* The company record is created **from the server-stored lookup**, never from fields sent by the browser, so
  edited / typed / pasted data cannot become a "verified" company (covered by a test).
* A `lookupRef` is random, single-use, expires (5 min before lookup, 30 min for review) and is bound to one GSTIN.
* The CAPTCHA text is forwarded to the provider and **never stored or logged**. Only the provider's opaque session id
  is kept server-side until the lookup finishes, then cleared.
* Company stores `gstVerification.source` (provider name + host) and `lookedUpAt`.
* Only the lookup fields below are stored; only `displayName` is editable later.

## Provider contract expected by `backend/src/services/gst/provider.js`
Configured in `backend/.env` (`GST_PROVIDER_*`, `GST_CAPTCHA_PATH`, `GST_SEARCH_PATH`):
```
GET  {BASE}{CAPTCHA_PATH}  -> { "sessionId": "...", "captchaImage": "<base64 or data: URL>" }
POST {BASE}{SEARCH_PATH}   <- { "gstin": "...", "captcha": "...", "sessionId": "..." }
                           -> taxpayer JSON using GST portal field names
```
**This contract is my assumption, not a documented provider API.** If your provider differs (different paths, auth,
field names, request shape) change only `fetchCaptcha`, `searchTaxpayer` and `normalise` in that one file.
The API key is sent in the header named by `GST_PROVIDER_API_KEY_HEADER`.

## Fields
| Stored field | Taxpayer JSON key(s) read |
|---|---|
| gstin | `gstin` (must equal the GSTIN requested, otherwise rejected) |
| legalName | `lgnm` / `legalName` (required) |
| tradeName | `tradeNam` / `tradeName` |
| status | `sts` / `status` (required) |
| registrationDate | `rgdt` |
| constitution | `ctb` |
| address | `pradr.addr.*` joined, or `pradr.adr` |
| taxpayerType, stateJurisdiction | `dty`, `stj` |

## Error handling (all tested against a local stand-in provider)
| Situation | Code (HTTP) | User sees |
|---|---|---|
| Malformed GSTIN / bad check digit | `VALIDATION_ERROR` (400) | Specific message, no provider call |
| GSTIN already has a workspace | `GSTIN_REGISTERED` (409) | Ask admin for an invite |
| Wrong CAPTCHA | `CAPTCHA_INVALID` (422) | Message + a fresh CAPTCHA loads automatically |
| CAPTCHA/session expired or reused | `CAPTCHA_EXPIRED` (422) | Load a new CAPTCHA |
| GSTIN not found | `GSTIN_NOT_FOUND` (404) | Message + fresh CAPTCHA |
| Provider timeout (`GST_TIMEOUT_MS`) | `GST_TIMEOUT` (504) | Retry message |
| Provider 5xx / unreachable | `GST_PORTAL_DOWN` (503) | Retry later |
| Provider rejects our key | `GST_PROVIDER_AUTH` (503) | Contact administrator |
| Provider rate limit | `GST_RATE_LIMITED` (429) | Wait and retry |
| Response missing fields / wrong GSTIN | `GST_INVALID_RESPONSE` (502) | Nothing saved |
| No provider configured | `GST_NOT_CONFIGURED` (503) | Setup warning; button disabled |

Provider error classification is by HTTP status plus keyword matching on the error body ("captcha", "expired",
"not found"). Real providers may word errors differently, so extend `call()` in `provider.js` once you see real responses.

## Limitations
* Lookup is only done at registration (no "refresh GST status" button).
* One GSTIN per company (multi-GSTIN is a bonus item, not built).
* Registration-date is stored as the provider returns it (typically `dd/mm/yyyy`).
