# Production infrastructure architecture

## Extension runtime

The Chromium Manifest V3 package registers the bundled `background.js` module as its service worker. The popup and dashboard send typed messages to the worker. The worker checks the sender and message schema, owns browser permissions and settings, and brokers access to local storage. Its service-worker globals are disposable.

Manual prompt and file inspection uses a bundled web worker. Input and redaction output stay in the browser. Opt-in provider content scripts are registered for explicitly granted HTTPS origins. The one-time page check uses `activeTab` and an isolated top-frame scan. It samples visible content and structural attributes, then returns bounded evidence identifiers. Optional browser rules block exact listed HTTP or HTTPS hosts for main-frame navigation.

| Data                                                                     | Store                   | Lifecycle                                                     |
| ------------------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------- |
| Preferences, consent, optional origin and last successful metadata check | Extension local storage | User-controlled reset and permission revocation               |
| Structured opt-in audit summaries                                        | IndexedDB               | Configured retention and explicit deletion                    |
| Threat snapshots, trust settings and bounded website findings            | IndexedDB               | One current and one previous snapshot, expiry, explicit clear |
| Current text, detection results and redaction preview                    | Memory                  | Worker or page lifetime                                       |

## Optional metadata service

The extension starts with no configured endpoint in every packaged channel. An operator supplies an exact HTTPS `onrender.com` origin, and the user grants permission for that origin. Requests use fixed GET paths, omit credentials and referrers, reject redirects, and verify bounded JSON. Local inspection, page indicators and unexpired cached intelligence continue to work during a service outage.

Render terminates HTTPS at its edge. The single FastAPI process serves health, version metadata and two optional fixed signed JSON files. It has no database, no outbound feed polling and no route that accepts user content. Its filesystem is disposable. Signed threat data is checked on-device against the confirmed operator key and interpreted as bounded hostname/category records.

```mermaid
flowchart LR
    Views[Popup and dashboard] --> Inspector[Bundled inspection worker]
    Views --> Broker[Extension service worker]
    Content[Opt-in content scripts] --> Broker
    Broker --> Storage[Extension storage and IndexedDB]
    Broker -->|Optional fixed HTTPS GETs| Edge[Render HTTPS edge]
    Edge --> API[FastAPI metadata service]
    Review[Reviewed operator snapshot] --> Signer[Offline signer]
    Signer -->|Signed JSON| API
```

See [extension architecture](ARCHITECTURE.md), [threat intelligence](THREAT_INTELLIGENCE_ARCHITECTURE.md), [deployment](DEPLOYMENT_GUIDE.md) and [permissions](PERMISSIONS.md).
