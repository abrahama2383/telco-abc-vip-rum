# Monitor VIP users only: WebView mini-apps + Dynatrace RUM

Demo app "Telco ABC". A React Native shell without any Dynatrace SDK opens mini-apps in a WebView.
Only VIP users are monitored. Regular users never download the Dynatrace RUM JavaScript, so they send nothing.

Demo rule: even last digit of the phone number = VIP, anything else = Regular. All phone numbers are dummies.

## Test result (23 Dec 2026)

Both users bought the same package, and the backend accepted both purchases.

| Check | VIP `081234567896` | Regular `081234567893` |
|---|---|---|
| RUM JavaScript in the page | Loaded | Not loaded |
| Beacons to Dynatrace | 11 | 0 |
| Dynatrace cookies | Set | None |
| User session in Dynatrace | Yes | None |

The on-device check page passed 8 of 8 for a VIP and 8 of 8 for a Regular user (iOS simulator).

| VIP | Regular |
|---|---|
| ![VIP checks](docs/img/ios-vip.jpg) | ![Regular checks](docs/img/ios-regular.jpg) |

VIP session in Dynatrace:

![VIP session](docs/img/dt-vip-session.jpg)

Full guide with screenshots, settings and the first version that failed:
[docs/vip-only-monitoring-guide.html](docs/vip-only-monitoring-guide.html) (English and Vietnamese). Download it and open it in a browser.

Not tested: a real Android phone, and a VIP rule based on customer tier.

## Where the logic is

| File | What it does |
|---|---|
| [`miniapps/vip-gate.js`](miniapps/vip-gate.js) | `categoryOf()` decides VIP or Regular. Writes the JavaScript tag for a VIP only |
| [`deploy/rum-snippet-vip.html`](deploy/rum-snippet-vip.html) | The one line that goes into `<head>` in place of the Dynatrace tag |
| [`deploy/deploy.sh`](deploy/deploy.sh) | Builds the same React app twice: `/spa/` (everyone monitored) and `/vip/` (VIP only) |
| [`mobile/App.tsx`](mobile/App.tsx) | Passes the phone number in the URL: `/vip/paket?msisdn=...` |
| `TelcoApi.java` | Same rule for the `tier` the API returns. Change both together |

Check the rule:

```bash
node miniapps-spa/vip-gate.test.js   # prints "gate ok"
```

## Dynatrace settings

Create a separate agentless web application for the VIP build:

1. Data privacy: opt-in mode on. It is a second lock. The main one is that the tag is not loaded.
2. Session property `category`: String, JavaScript API, stored as session property.
3. Cross-origin XHR regex for the API host, for example `api\.demo\.example\.com`.

After saving, wait until the Cluster ActiveGate serves the new tag every time. In our test this took more than 10 minutes.

## Run it

Replace the placeholders first:

| Placeholder | File |
|---|---|
| `<vm-name>`, `<zone>`, `<gcp-project>`, `demo.example.com` | `deploy/deploy.sh` |
| `<activegate-ip>` | `deploy/Caddyfile` |
| `<environment-id>`, `<application-id>`, `<vip-application-id>`, `demo.example.com` | `deploy/rum-snippet.html`, `deploy/rum-snippet-vip.html` |
| `demo.example.com` | `mobile/App.tsx` |

`miniapp.`, `api.` and `bf.` under your host name must point to the VM. Caddy gets the certificates.

```bash
deploy/deploy.sh
cd mobile && npm install
(cd ios && pod install) && npx react-native run-ios     # or: npx react-native run-android
```

## Good to know

- The gate controls frontend data only. If OneAgent runs on the API host, it still traces API calls of Regular users.
- `/spa/` and `/vip/` share cookies. Stay in one mode during a demo, or both end up in one user session.
- Phone numbers are sent as user tags. Hash them if your privacy policy requires it.
- Anyone can edit the URL. Use the category for monitoring only, never for prices or rights.
- `/api/admin/chaos` and `/api/debug/echo` are demo tools without login. Remove them before production.
- `npm test` in `mobile/` fails ("Cannot use import statement outside a module"). This is a known open issue.
