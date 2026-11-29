# Vantis — Crypto Intelligence

Crypto Intelligence voor crypto en aandelen. Prototype van Rijnstad Marketing Solutions.
Vantis is een **informatieplatform**: geen handel met echt geld (alleen oefengeld), geen bewaring van tegoeden, geen persoonlijk beleggingsadvies.

## Architectuur
Eén Cloudflare Worker (`vantis`) doet alles:

| Onderdeel | Waar |
|---|---|
| App (statische bestanden) | `site/` (gebouwd uit `src/` met `python build.py`) |
| API (accounts, 2FA, voorkeuren, portefeuilles, push, Stripe) | `worker/index.js` |
| 24/7 scanner (elke 5 min) + dagelijkse backtest (03:17 UTC) | `worker/index.js` → `scheduled`, logica in `worker/market.js` |
| Web Push (VAPID + aes128gcm, zonder bibliotheek) | `worker/push.js` |
| Stripe Checkout, klantportaal, webhook | `worker/billing.js` |
| Database | D1 `csa-db` (EU-jurisdictie), schema in `migrations/` |
| App-verpakking iOS/Android | Capacitor (`capacitor.config.json`) |

De oude link `csa-app-e9b.pages.dev` stuurt automatisch door naar de Worker.

## Publiceren
Elke push naar `main` → GitHub Actions: testen, bouwen, D1 aanmaken/migreren, Worker publiceren, geheimen zetten.

### GitHub-secrets (Settings → Secrets → Actions)
Verplicht:
- `CLOUDFLARE_API_TOKEN`: token met **Workers Scripts: Edit**, **D1: Edit**, **Cloudflare Pages: Edit**, **Account Settings: Read**
- `CLOUDFLARE_ACCOUNT_ID`

Optioneel (alles werkt zonder; met sleutel komt er meer data of betalen bij):
| Secret | Wat het toevoegt |
|---|---|
| `FINNHUB_KEY` | Aandelenkoersen, sectoren, extra nieuws (gratis sleutel via finnhub.io) |
| `COINGECKO_KEY` | Hogere limieten voor marktwaarde/dominantie/trending (gratis demo-sleutel) |
| `CRYPTOCOMPARE_KEY` | Hogere limieten voor cryptonieuws |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | Premium-abonnement via Stripe |
| `PREMIUM_PRICE_LABEL` | Prijs op de knop, bijv. `€ 9,99 per maand` |

`ENC_KEY` (versleuteling van 2FA-geheimen) wordt bij de eerste deploy automatisch aangemaakt en nooit overschreven.

### Livegang en abonnementen (1 januari 2027)
- **Tot `LAUNCH_AT`** (in `wrangler.jsonc`) is Vantis "coming soon": iedereen kan zich aanmelden (pre-signup), maar alleen staff (een rol of beheerder) komt in de app. De rest ziet een wachtscherm met aftelklok. De website toont dan een aftelklok en "Nu aanmelden".
- **Pre-signups** (aangemeld vóór de launch; ook alle bestaande accounts zonder rol) krijgen de eerste keer dat ze Vantis openen vanaf de launch `PROMO_DAYS` (10) dagen `PROMO_TIER` (Ultimate) gratis, zonder betaalgegevens. Daarna valt het abonnement automatisch terug (cron). Nemen ze tijdens die 10 dagen een abonnement, dan start de betaling pas na de gratis periode.
- **Afschermen**: met `PREMIUM_ENFORCED: "false"` worden betaalde functies vanaf de launch automatisch afgeschermd, maar alleen als Stripe gekoppeld is. `"true"` = nu al, `"never"` = nooit.

### Stripe koppelen (één geheim)
1. Maak een Stripe-account (bedrijfsgegevens, bankrekening, identiteit) en zet iDEAL/SEPA aan bij Betaalmethoden.
2. Kopieer de **geheime sleutel** (`sk_test_…` om te testen, later `sk_live_…`) naar het GitHub-secret `STRIPE_SECRET_KEY` en start de deploy.
3. De deploy roept `/api/billing/setup` aan. Die maakt in Stripe de producten Plus, Pro, Elite en Ultimate aan (per maand en per jaar, prijzen inclusief btw) en de webhook naar `/api/billing/webhook`, en bewaart de prijs-id's en het webhookgeheim in de database. Veilig om te herhalen. Wissel je van test naar live, dan gebeurt dit opnieuw voor live.
4. Zet in Stripe bij Instellingen → Billing → Klantportaal opzeggen en wisselen van abonnement aan.

Losse `STRIPE_PRICE_*`- en `STRIPE_WEBHOOK_SECRET`-secrets werken nog steeds en gaan voor.

## App Store en Google Play (Capacitor)
Voorbereid; de store-accounts komen later.
```bash
npm install
VANTIS_API_ORIGIN=https://vantis.<jouw-subdomein>.workers.dev npm run cap:sync   # bouwt site/ met het API-adres
npx cap add ios        # eenmalig, op een Mac met Xcode
npx cap add android    # eenmalig, met Android Studio
npm run cap:ios        # of: npm run cap:android
```
Aandachtspunten voor de stores:
- **Betalen in iOS:** Apple eist in-app aankopen voor digitale abonnementen. In de native app staat daarom geen koopknop. Beslis vóór indienen hoe Premium in de iOS-app werkt.
- **Pushmeldingen in de native apps** vragen APNs (Apple) en Firebase (Google); de huidige push werkt in browsers en de webapp op het beginscherm.
- Bij financiële apps vragen beide stores om een duidelijke disclaimer en privacyverklaring.

## AI-laag (volgende fase)
`/api/ai/briefing` bestaat al als aansluitpunt (antwoordt nu `501`). Plan: dagelijkse marktbriefing en samenvatting van nieuws bij "Waarom beweegt het?", met vaste regels: uitleggen en scenario's geven, nooit "koop" of "verkoop".

## Lokaal ontwikkelen
```bash
npm install
npx wrangler d1 migrations apply csa-db --local
npm run dev            # http://localhost:8787, cron testen via /__scheduled?cron=*/5+*+*+*+*
npm test               # unit-tests (push-versleuteling, TOTP, wachtwoorden, Impact Score, scanner)
node test/api.e2e.mjs  # end-to-end tegen de lokale worker
```

## Databronnen (alleen gratis)
Bitvavo (crypto, realtime in de browser) · Coinbase en Kraken (koers op het moment van een oefenorder, vanaf de server) · CoinGecko (marktwaarde, dominantie, trending) · alternative.me (Fear & Greed) · CryptoCompare en Finnhub (nieuws) · Finnhub (aandelen, met gratis sleutel) · TradingView-widgets (grafieken, kalender, heatmap).
Nog niet gekoppeld (betaald): liquidaties, ETF-stromen, on-chain/whale-data. De app toont die punten als "nog niet gekoppeld".
