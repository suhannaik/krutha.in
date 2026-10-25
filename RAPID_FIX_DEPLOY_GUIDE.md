# Krutha Rapid Fix — Deployment Guide

## What this patch changes

1. **Guru / morning bulletin separation:** the automatic daily bulletin now calls `/api/ai/daily-bulletin`, not `/api/ai/chat`. This prevents the automatic bulletin from masquerading as an interactive Guru request in the Network panel and keeps the two flows separate.
2. **No repeated AI polling:** the app no longer requests a new AI bulletin every five minutes. It generates the bulletin once per day, while the market ticker still loads.
3. **Blank Guru reply guard:** the chat UI refuses to add an empty assistant message and displays a clear retry message instead.
4. **Mandi search:** pressing Enter in the crop search field sends the crop to the verified market-data API, rather than only searching the first locally loaded batch. The result limit is increased to the endpoint's supported maximum of 100. Only official verified prices are displayed; this does not guarantee that every crop has published market data.
5. **Tools discoverability:** a visible jump menu links to Cost & Profit, Fertilizer, Irrigation, and Spray Mixing calculators.

## Important limits

- This is a **source-code patch**, not a claim that the live website has been fixed. The project must be built and deployed, then tested on the deployed URL.
- I could not complete `npm ci` in this environment because dependency installation timed out. Therefore a full production build has **not** been verified here. Run the build in Google AI Studio or Cloud Shell before deploying.
- Mandi results depend on the official data provider having records for the crop/date. No fake price fallback is added.
- Keep `GEMINI_API_KEY` only in the server/Cloud Run environment. Do not put it in frontend variables or commit it into source.

## Fast deployment steps

1. Keep a backup of the currently deployed source and note the current Cloud Run revision.
2. Import/extract this ZIP into the **existing Krutha project** in Google AI Studio. Do not start a new project and do not replace Firebase/Cloud Run settings.
3. Review the five changed source files: `server.ts`, `services/geminiService.ts`, `App.tsx`, `components/ChatInterface.tsx`, and `components/MandiDashboard.tsx`.
4. Install dependencies with `npm ci`.
5. Run `npm run build`. Do not deploy if the build fails. Fix only the reported errors, then build again.
6. Confirm the server environment has `GEMINI_API_KEY` set securely. Do not paste the key into the AI Studio prompt or this repository.
7. Deploy to a staging/revision first if available, then test the checks below. Promote the revision only after all pass.

## Required live smoke tests

### Guru
- Open DevTools → Network, filter `daily-bulletin` and `chat`.
- On a fresh daily login, the bulletin should call `/api/ai/daily-bulletin` once.
- Ask Guru a normal question. Its request should be `POST /api/ai/chat` with the exact question in `message` or `query`.
- Confirm the response is non-empty JSON with `success: true` and `text` containing the answer, and the same answer appears in the chat UI.
- Test a second question and confirm it does not trigger another bulletin request.
- Test a temporary API failure and confirm an error message is shown instead of a blank bubble.

### Mandi
- Search for a crop that is not in the popular filter list and press Enter.
- Confirm the request includes `commodity=<typed crop>` and the result list reflects the response.
- If the official provider has no record, confirm the page says data is unavailable instead of inventing a price.

### Farm Tools
- Open Farm Tools and use all four jump buttons: Cost & Profit, Fertilizer, Irrigation, Spray Mixing.
- Confirm each button scrolls to its calculator and that each calculator renders.

### Basic regression
- Log out and log back in.
- Open My Farm, Soil, Government Schemes, and Mandi.
- Check `/api/health` reports `status: ok` and `ai: configured` (never expose the actual key).

## Copy-paste prompt for Google AI Studio

Apply the supplied Krutha Rapid Fix patch to the existing project. Preserve the current design, Firebase authentication, Firestore data, Cloud Run configuration, all existing features, and all existing API contracts unless a change is explicitly described in this patch. Do not rewrite the project from scratch. Inspect the changed files and resolve any compile/type errors caused by this patch only. Run `npm ci` and `npm run build`; report the exact output. Do not claim tests passed unless they were actually run. Keep `GEMINI_API_KEY` server-side only. Then provide a short diff summary and a deployment checklist. Do not modify other modules until Guru, Mandi search, and all four Farm Tools pass the smoke tests in RAPID_FIX_DEPLOY_GUIDE.md.
