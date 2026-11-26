# Economic Calendar — Live via PipAtlas

Replace the Finnhub-powered economic calendar with the free, keyless PipAtlas endpoint so the landing-page calendar module shows real upcoming macro events instead of simulated placeholders.

## Who it's for
Traders and visitors on the LiquidityLens dashboard who want to see scheduled volatility events (CPI, rate decisions, NFP, etc.) without the site owner needing a paid data plan.

## Core features and experience
- The Economic Calendar module preview shows live events (name, currency, impact, forecast/previous, date) pulled from PipAtlas instead of the current simulated list.
- The calendar keeps the existing graceful-fallback contract: if PipAtlas is unreachable or returns no usable events, the module clearly shows SIMULATED data rather than breaking or showing an empty panel.
- No API key is required from the user — PipAtlas's free endpoint is keyless.
- The existing LIVE / SIMULATED badge on the calendar tab updates automatically based on which data is actually shown.
- Upstox (Indian markets) remains on SIMULATED fallback as before; this change only touches the economic calendar.

## User flow
1. Visitor scrolls to the Modules section and opens the Economic Calendar tab.
2. The frontend requests the calendar from the backend.
3. If live PipAtlas data is available, the module shows real upcoming events with a LIVE badge.
4. If not, the module shows the existing sample events with a SIMULATED badge, unchanged from today.

## UI/UX feel
Identical to the current cinematic dark calendar preview — same list layout, impact dots, and badges. Only the data source and the LIVE/SIMULATED label change.

## Implementation phases
### Phase 1 (built now): Swap the calendar provider
- Replace the Finnhub calendar call in the backend with the PipAtlas free endpoint, keeping the same response shape the frontend already consumes.
- Keep the existing MongoDB cache and hourly polling so the shared free endpoint is not hammered by every visitor.
- Preserve the graceful fallback so an unavailable PipAtlas shows SIMULATED instead of an error.
- Remove the Finnhub calendar requirement (the invalid Finnhub key no longer matters for this feature).

### Phase 2 (later): Re-enable India/index markets
- Add a valid Upstox key so Indian stocks and indices switch from SIMULATED to live quotes.

### Phase 3 (later): Product hardening
- Real auth, gated dashboard, waitlist backend, and AI analysis bot.

## Assumptions
- The user accepts PipAtlas's personal/educational-use terms and will handle any commercial licensing directly.
- The free, keyless PipAtlas endpoint is acceptable for the live calendar; no paid provider is substituted.
- No other provider integrations (news, crypto, forex, US stocks) are changed.
- The economic calendar module stays a landing-page preview (not a full dedicated page) for now.
