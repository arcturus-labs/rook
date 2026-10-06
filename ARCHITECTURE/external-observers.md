# External observers

Observers identify environments and report activations/deactivations through the common environment API. Reports identify the environment and can include capabilities, reminders, and metadata; environment identity is independent of the observer. Observers do not own durable repository content or approval decisions.

## Chrome observer

Code: [`observers/chrome/`](../observers/chrome/).

- A Chrome extension observes visited websites and reports `web:` environments.
- Discovers published capability information such as `llms.txt`, well-known agent files, and A2A agent cards.
- Supplies discovered information to the environment service.

## Mac observer

Code: [`observers/mac/`](../observers/mac/).

- Uses macOS accessibility to identify applications and report `mac:` environments.
- Preserves useful application context such as workspaces, vaults, and projects.

## Future work

- Add more observers, including application-specific observers and participating environments.
- Extend observers to publish state changes to the environment service alongside activations and deactivations.
- Implement access boundaries for observation, data sharing, and capability use, including permissions and review of discovered content. Logged-in browser access does not imply blanket authorization.
