# 🎮 OMOD

**Your Games, Your Style.**

OMOD is an open-source Windows mod manager built with Electron. Each supported game has its own manager for installing, enabling, and disabling mods. Nexus Mods provides artwork and game details for titles registered in [the game catalog](src/games.js).

## 🧪 Project status

OMOD is in early development. **Assassin's Creed II** is the first supported title.

Its manager imports extracted `DataPC*.forge` replacements that match existing archives in the Windows game folder. Close the game before changing mods. OMOD stores the original and modded copies in `.omod-ac2` inside the game folder. **Disable** restores the pre-install file and keeps the mod available to enable again. **Uninstall** restores the pre-install file before removing the managed copies. File formats that require a separate loader or patcher are outside this first implementation.

## 🚀 Run locally

Install Node.js 24 and npm, then run these commands from the repository root.

```powershell
npm ci
npm run dev
npm test
```

Press `Ctrl+R` to reload the interface in development. Restart OMOD after changing its main process or preload code.

## 🕹️ Request a game

Open an issue using the **🎮 Game support request** form. Include the game's Nexus Mods page, Windows storefronts, and any mod installation instructions you can share.

## 🤝 Contribute

See the [contribution guide](CONTRIBUTING.md) to add a game manager, fix a bug, or improve the app.

## 📄 License and credits

OMOD's code is available under the [MIT License](LICENSE). The bundled [Roboto](src/fonts/OFL-Roboto.txt) and [Orbitron](src/fonts/OFL-Orbitron.txt) fonts have their own SIL Open Font Licenses. Game artwork and metadata come from [Nexus Mods](https://www.nexusmods.com/).

The Games hero photograph is by [SankalpSasnur via Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ARGB_desktop_computer_setup_with_keyboard_and_monitor.jpg). The bundled motherboard photograph is by [Lenharth Systems via Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AComputer_Motherboard_Closeup.jpg). Both are licensed under CC0.
