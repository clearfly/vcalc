VoIP Bandwidth Calculator
---
A simple, standalone, web-based VoIP bandwidth calculator.

Calculates media bandwidth and estimated signaling overhead based upon codec, WAN type, and the number of concurrent calls.

## Linking to results
Changing an input updates the page URL, so you can copy it to share the results. For example, `?wan=adsl&codec=g729&calls=20`.

| Parameter | Values | Default |
|---|---|---|
| `wan` | `eth`, `t1ppp`, `adsl` | `eth` |
| `codec` | `g711u` (G.711 or G.722), `g729` | `g711u` |
| `calls` | 1 to 50, or 100 to 1000 in steps of 100 | `1` |

Missing or invalid values use the default.
