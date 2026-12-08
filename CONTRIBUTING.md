# 🤝 Contributing to OMOD

## 💬 Before opening a pull request

Search existing issues for your change. For a new game, open or link a **🎮 Game support request** so contributors can share game-specific modding instructions in one place. For a bug, include the Windows version, reproduction steps and any relevant logs with secrets removed.

## 🛠️ Local development

Follow the [setup instructions](README.md#-run-locally), make your changes on a branch, and run `npm test`. For user interface changes, include a screenshot or a short recording. For a game manager, describe the game edition and storefront you tested, plus the observed install, enable, and disable behavior.


## 🧩 Add a game manager

Create a module for the game under `src/games/`, then register it in the map in `src/games.js`. Use the numeric Nexus game ID as the key and an object with `name` and `manager` as the value. Register the game once its manager is implemented and tested.

Each manager provides these async methods:

| Method | Behavior |
| --- | --- |
| `validateFolder(folder)` | Checks for game-specific files and throws if the selected folder is invalid. |
| `list(folder)` | Returns managed mods as `{ id, name, enabled }` entries. Use stable string IDs and read the actual enabled state. Set `conflicted` when an external change prevents safe switching. |
| `install(folder, sources)` | Installs the selected local files using the game's format and paths. Returns `{ name, status }` entries, with status `installed`, `exists`, or `failed`. |
| `setEnabled(folder, modId, enabled)` | Enables or disables a managed mod using the game's loader or deployment rules. Validate the ID against that manager's records. Repeating the same request should be safe. |
| `uninstall(folder, modId)` | Removes a managed mod after restoring any displaced game files from verified backups. Keep the mod record and backups if restoration fails. |

Use the shared copy helper in `src/install.js` when the game supports that installation method. Keep each game's format checks, loader rules, conflict handling and tests in its manager. Managers must keep mod-controlled paths inside their approved directories and preserve original game files when enabling or disabling a mod.
