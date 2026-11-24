# Rook setup (for an agent)

You are an agent helping a person set up Rook on their Mac. Read this whole file before doing anything. Your job is to explain the pieces, ask the person the decision points in Step 2, set up exactly what they choose, and then walk them through a demo that proves it works. Do not install anything the person has declined, and do not change files outside this checkout without telling them what and why.

Rook is a local system that makes the person's own agent aware of the websites and apps they are using and able to use what those places offer. See the [README](../README.md) for the idea. This file is only the setup.

## Step 0: Make sure the code is on this machine

Rook runs from a local copy of its repository, and everything below (the server, the helper, the extension, the plugins, the login items) points at that copy. Do not assume it exists. `REPO` means the absolute path of the folder that contains `scripts/` and `docs/`; use it everywhere below.

- **If you are reading this file from inside a checkout** (the person pointed you at `docs/rook-setup.md` in a folder on this machine), set `REPO` to that folder and confirm: `test -f "$REPO/scripts/run.sh" && echo ok`.
- **Otherwise the code is not here yet** (for example you were given this file from the web, or the person has never downloaded Rook). Tell them so, and ask where to keep it. Suggest a stable place such as `~/rook` or their usual projects folder. Explain that it has to stay there: the plugins and login items point at that exact path, and moving it later breaks them. Then clone it (you need `git`; `xcode-select --install` provides it if it is missing):

  ```sh
  REPO=/absolute/path/to/rook          # where the person chose
  git clone https://github.com/arcturus-labs/rook.git "$REPO"
  ```

  This needs no account. If the clone is refused (a private fork, or the person prefers SSH), use `git clone git@github.com:arcturus-labs/rook.git "$REPO"` or `gh repo clone arcturus-labs/rook "$REPO"` with their agreement. Afterward, continue from `$REPO/docs/rook-setup.md`, which matches the code you just downloaded.
- To update later: `git -C "$REPO" pull`, then rebuild and reload what changed (each section below says how; a restarted server picks up new code).

## Step 1: Understand the pieces

Three kinds of piece have to be running for Rook to be useful.

| Piece | What it is | What it does |
| --- | --- | --- |
| **Rook server** | A local service on `127.0.0.1:7665` (data in `~/.rook`). | Receives what the observers see, saves it, and answers the agent's questions. Everything else depends on it. |
| **Observers** | A **Mac helper** (a small background program) and a **Chrome extension**. | Notice where the person is. The Mac helper reports which native app is in front and reads that app's own published guidance and scripting dictionaries. The Chrome extension reports the website in front and discovers what the site offers: agent skills, `llms.txt`, and WebMCP tools. For sites listed in one of Rook's local artifact stores (the demo store ships with a package for the Chimera vocal synthesizer site), it also injects the store's WebMCP tools into the page. |
| **Agent plugins** | One small plugin per agent: Pi, Claude Code, Codex, Oh My Pi, OpenCode. | Tells that agent Rook exists, so it asks the server which environments the person is in and what they can do. |

Everything stays on the person's machine: the server only listens on loopback. Say this plainly when you explain it, along with what each observer sees:

- The **Chrome extension** asks for access to all sites, because capability files can live on any site. It reports the address and title of the page in front. It does not read page text or selections. On pages that match a package in a local artifact store, it runs that package's script (from this checkout's `demo-artifact-store` or `~/.rook/artifact-store`) in the page to register tools. Chrome's own per-site controls can limit it.
- The **Mac helper** sees only which regular app is in front (its bundle ID and name) and reads files inside that app's own bundle. It does not use Accessibility, read windows or documents, or take screenshots.

## Step 2: Lay it out for the person and ask

Before installing anything, show the person this understanding in your own words (short, no jargon dumps) and ask for each decision. Wait for their answers.

1. **Mac helper.** *Recommended: yes, and turn it on automatically whenever the Mac starts or the person logs in.* Without it, Rook cannot see native apps.
2. **Chrome extension.** *Recommended: yes.* Without it, Rook cannot see websites.
3. **Rook server at login.** *Recommended: yes.* The server must be running whenever the observers are. If it is not started at login, the person has to start it by hand after every restart.
4. **Which agents do they use?** List the plugins in `plugins/` (Pi, Claude Code, Codex, Oh My Pi, OpenCode) and ask which of those they actually use. Install a plugin only for the agents they name. (`plugins/claude-cowork/` is empty: there is no Cowork plugin yet. Say so if they ask.)

Follow their answers. If they decline something, do not install it, then tell them honestly what that means:

| If they skip... | Consequence |
| --- | --- |
| The server | Nothing works. The observers have nowhere to report and the agent has nothing to ask. |
| The Chrome extension | Rook cannot see websites, so no site capabilities (including the pizza demo in Step 9). Native apps can still work. |
| The Mac helper | Rook cannot see native apps. Websites can still work. |
| All agent plugins | The agent does not know Rook exists. Rook still collects and the browser view at `http://127.0.0.1:7665/rook/client/` still works, but no agent will use it. |
| Start at login | Everything works until the next restart or login, then the person must start the server and helper again by hand. |
| One agent's plugin | Rook works in the agents that have it, and not in that one. |

Offer to proceed with the recommended setup and ask whether they want any changes. Then do Steps 3 to 9 for the pieces they chose.

## Step 3: Check prerequisites

Run these and report what is missing. Fix what you can with the person's agreement.

```sh
git --version
node -v                                   # must be v24 or newer
npm -v
swift --version && xcode-select -p       # needed to build the Mac helper (Xcode command line tools)
ls "/Applications/Google Chrome.app"     # needed for the Chrome extension
```

If Xcode command line tools are missing, `xcode-select --install` opens a system dialog the person must click through. The Mac helper is verified only on macOS 27 / Apple silicon with Swift 6.3; say that if their machine differs.

## Step 4: Start the Rook server

```sh
cd "$REPO" && scripts/run.sh
curl -s http://127.0.0.1:7665/rook/environments    # should print a JSON array (possibly [])
```

`scripts/run.sh` installs missing dependencies, builds what changed, and starts the server in the background. It uses `~/.rook` and port `7665` by default. Open `http://127.0.0.1:7665/rook/client/` to see the browser view.

If startup fails with an "Unsupported database schema version" message, an older Rook database is in `~/.rook`. There is no migration. **Do not delete it without asking:** explain that resetting loses saved Rook data (saved capabilities and reminders), and only if the person agrees, stop the server and delete `rook.sqlite`, `rook.sqlite-wal` and `rook.sqlite-shm` in that folder. See [scripts/README.md](../scripts/README.md).

Stop it later with `scripts/run.sh stop`.

## Step 5: Start the Mac helper (if chosen)

```sh
cd "$REPO" && scripts/mac-observer.sh build && scripts/mac-observer.sh start
scripts/mac-observer.sh status                 # "Selected Mac observer is running."
```

It needs no Accessibility or other permission prompt. Verify it works: ask the person to click into two different apps (for example Finder, then Notes), then run:

```sh
curl -s http://127.0.0.1:7665/rook/environments | grep -o '"environment_id":"mac:[^"]*"'
```

You should see `mac:` entries for the apps they used. (Rook only lists apps the person actually focused. The helper ignores itself, background apps and the login window.)

Stop it with `scripts/mac-observer.sh stop`.

## Step 6: Start at login (if chosen)

Rook does not install itself as a login item. Do this only with the person's agreement, because it adds files to `~/Library/LaunchAgents`. Each launcher starts a detached background process and exits, which is expected: launchd will list the job as "not running, last exit code 0" while Rook keeps running. `AbandonProcessGroup` is what keeps the background process alive after the launcher exits. This exact setup was tested with launchd.

Write one launch agent per piece the person chose (the server, and the Mac helper):

```sh
NODE_DIR="$(dirname "$(command -v node)")"
LA="$HOME/Library/LaunchAgents"; LOGS="$HOME/Library/Logs/Rook"; mkdir -p "$LA" "$LOGS"

make_agent() {   # make_agent <label-suffix> <script-name>
  label="com.arcturus-labs.rook.$1"
  cat > "$LA/$label.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>$REPO/scripts/$2</string><string>start</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>$NODE_DIR:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>AbandonProcessGroup</key><true/>
  <key>StandardOutPath</key><string>$LOGS/$1.out.log</string>
  <key>StandardErrorPath</key><string>$LOGS/$1.err.log</string>
</dict></plist>
EOF
  plutil -lint "$LA/$label.plist"
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null
  launchctl bootstrap "gui/$(id -u)" "$LA/$label.plist"
}

make_agent server run.sh                # if they chose start-at-login for the server
make_agent mac-observer mac-observer.sh # if they chose the Mac helper at login
```

Use the person's real `ROOK_HOME` or `ROOK_PORT` only if they chose non-default values (add them under `EnvironmentVariables`; they must match everywhere). Verify with `curl -s http://127.0.0.1:7665/rook/environments` and `scripts/mac-observer.sh status`. Warn them that moving or deleting this checkout breaks these agents, and that logs are in `~/Library/Logs/Rook/`. To remove one later: `launchctl bootout gui/$(id -u)/com.arcturus-labs.rook.<suffix>`, delete its plist, and stop the process with the matching `stop` command.

## Step 7: Install the Chrome extension (if chosen)

You cannot do this reliably from the shell: Chrome only loads unpacked extensions through its own interface. Build it, then walk the person through it step by step, confirming each step before the next. If they have computer-use or browser-control tools and say you may use them, you can click for them; otherwise guide them.

1. **Build** (you do this):
   ```sh
   cd "$REPO" && npm ci --prefix observers/chrome && npm run build --prefix observers/chrome
   echo "$REPO/observers/chrome"    # tell the person this exact folder: it contains manifest.json
   ```
2. In Chrome, open `chrome://extensions` (you can try `open -a "Google Chrome" "chrome://extensions"`, or ask them to type it in the address bar).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder printed above. In the file dialog, press `Cmd+Shift+G` and paste the path. Make sure it is the folder that directly contains `manifest.json`.
5. Confirm "Rook" appears and is enabled. Chrome may show a notice about developer-mode extensions when it starts: they should dismiss it, not disable Rook.
6. **Pin it to the toolbar** so it is one click away. Click the puzzle-piece **Extensions** button at the right end of Chrome's toolbar, then click the **pin** icon next to Rook. Its icon now stays in the toolbar. Clicking it opens a side panel beside the page showing which environments Rook currently sees, which is also the easiest way for the person to check that Rook is working.
7. Open the extension's **Details → Extension options** and confirm **Rook service port** is `7665` (change it only if they use another port).
8. Under **Details → Site access**, choose **On all sites**. Rook needs this to look for capability files; Chrome's per-site controls still apply.
9. Enable WebMCP for testing: open `chrome://flags/#enable-webmcp-testing`, set **WebMCP for testing** to **Enabled**, then **Relaunch** Chrome. This is needed for the demo in Step 9.
10. Check it: ask them to open any website, then run `curl -s http://127.0.0.1:7665/rook/environments | grep -o '"environment_id":"web:[^"]*"'`. The site should be listed. The pinned Rook icon's side panel shows the same list.

After any later change to the extension's source, rebuild and click **Reload** on its card, then reload open tabs.

## Step 8: Install the agent plugins (for the agents they named)

For each agent the person named, set up its plugin from this checkout. Use the production defaults (do not export `ROOK_HOME` or `ROOK_PORT`); if the server uses other values, the same values must be supplied to the plugin. Always preserve the person's existing agent configuration: add Rook, never overwrite. Each plugin takes effect only in a **new session** of that agent. First run once: `cd "$REPO/service" && npm ci`.

Many of these are "load per launch" integrations, so tell the person the command they will use and offer to create a shell alias or launch script for it.

- **Pi:** launch with `pi -e "$REPO/plugins/pi"`.
- **Claude Code:** the build refuses to overwrite an existing folder, and `plugins/claude-code/dist` is generated, git-ignored output that may already exist from an earlier build. If it does, tell the person and delete only that folder first. Then `node "$REPO/plugins/claude-code/build.mjs" "$REPO/plugins/claude-code/dist"`, then `claude plugin validate --strict "$REPO/plugins/claude-code/dist"`, and launch with `claude --plugin-dir "$REPO/plugins/claude-code/dist"`. Tell them it runs a hook at session start; they should review it.
- **Codex:** same rule: if the generated, git-ignored `plugins/codex/dist` already exists, tell the person and delete only that folder first. Then `node "$REPO/plugins/codex/build.mjs"`, then `codex plugin marketplace add "$REPO/plugins/codex/dist"` and `codex plugin add rook@rook-local`. In a new Codex session, open `/hooks` and trust Rook's hook (installing does not trust it).
- **Oh My Pi:** launch with `omp -e "$REPO/plugins/omp"`.
- **OpenCode:** `cd "$REPO/plugins/opencode" && npm ci`, then add `"$REPO/plugins/opencode"` to the `plugins` array in the person's project `opencode.json`, keeping existing entries. Tell them that live model use of this adapter is not yet verified, so it may not work in their setup.

Each plugin's own README (`plugins/<agent>/README.md`) has update and uninstall details. Then confirm with the person that they have started a new session of that agent with the plugin loaded.

## Step 9: Demo and verification

This proves the whole chain: Chrome extension → server → plugin → their agent. Tell the person:

1. **Open a new agent with no prior context** (a fresh session of an agent that has the Rook plugin loaded), so you know the plugin is what makes it work, not conversation history.
2. In Chrome (the profile with the Rook extension), open the **Pizza Maker** demo: <https://googlechromelabs.github.io/webmcp-tools/demos/pizza-maker/>. Rook needs extension site access, not the website's **Access other apps and services on this device** permission: all local-server requests run in the extension. That site permission may remain denied. If an older Rook installation causes a prompt, rebuild/reload the extension and refresh the page.
3. In the new agent, ask it to **make a pizza based on that webpage** (for example: "Take a look at the website I have open and make me a pizza with everything"). The agent should find the page's environment through Rook, learn its pizza tools, and build the pizza on the page while they watch.

If it works, they have the full thing. **If anything goes wrong, tell them to come back to you and ask for help**, and then help them. Diagnose in this order:

```sh
cd "$REPO"
curl -s http://127.0.0.1:7665/rook/environments | grep -o '"environment_id":"web:googlechromelabs[^"]*"'   # is the page seen at all?
scripts/check-chrome-webmcp.sh            # are all 7 pizza tools live?  (JSON; exit 0 = pass)
scripts/check-chrome-webmcp.sh --live     # does a live call through the page work?
```

WebMCP tools and generated skills exist only while the owner page is connected; they are not saved in SQLite. Invocation templates include an exact `registration_id`: refresh definitions after a stale-registration error and never replay an old invocation. The environment landing and WebMCP detail views update every five seconds; static artifact details do not poll. Native WebMCP or a page-provided polyfill is supported (Rook prefers native).

Common causes: the server is not running; the extension is not loaded or not allowed on all sites; the WebMCP flag is not enabled and Chrome was not relaunched; the pizza tab is a duplicate or sleeping tab (keep one tab open and awake, then refresh); or the agent was not started fresh with the plugin. [observers/chrome/SETUP.md](../observers/chrome/SETUP.md) has the full diagnostic list.

Optional second check, for the artifact store: after the extension is rebuilt and reloaded, open <https://chimera-vocal-synth.vercel.app/> in that Chrome and wait about 15 seconds, then run (the WebMCP flag from step 9 above is not needed for this check: Rook installs its own bundled fallback when the page has no native WebMCP):

```sh
curl -s 'http://127.0.0.1:7665/rook/environments/detail?environment_id=web%3Achimera-vocal-synth.vercel.app' | grep -o '"name":"chimera_[a-z_]*"'
```

You should see the `chimera_` tools (overview, state, configure, speak, sing, stop). Rook injected them from `demo-artifact-store`; the site publishes none itself. If they are missing, open the extension's **service worker → Inspect** console and look for `injectable.install` lines: `installed` is success, `retry` and `gave_up` carry a category (`script_error`, `timeout`, `unsupported`, `not_ready`), and a retry run takes about a minute. Pages that forbid evaluating script text report `unsupported`.

When it works, remind them: the same setup also covers any Mac app they focus (try Finder or Notes) and any website that publishes agent skills, `llms.txt`, or WebMCP tools. The pinned Rook icon in Chrome's toolbar, and the browser view at `http://127.0.0.1:7665/rook/client/`, show what Rook currently sees.

## Reference

- Start/stop: `scripts/run.sh [start|stop]`, `scripts/mac-observer.sh [build|start|status|stop]`.
- Data and logs: `~/.rook` (database, saved capabilities and reminders, `logs/service.log`); login-item logs in `~/Library/Logs/Rook/`.
- Defaults: port `7665`, activity window 30 minutes, artifact stores `demo-artifact-store` (in this checkout) and `~/.rook/artifact-store` (`ARTIFACT_STORES`). Configuration details: [ARCHITECTURE/environment-service.md](../ARCHITECTURE/environment-service.md#configuration).
- Other docs: [scripts](../scripts/README.md), [Chrome observer](../observers/chrome/README.md), [Mac observer](../observers/mac/README.md), [product](../PRODUCT/README.md).
