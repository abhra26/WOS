<<<<<<< HEAD
# WOS
=======
# WOS — Work Operating System

Evidence-based, local-only work tracking. Logs your GitHub activity, work blocks, projects and leave — all stored on your machine.

---

## Requirements

- Ubuntu 22.04 or later
- Git (`sudo apt install git` if not already installed)
- A GitHub account

That's all. No developer tools needed.

---

## Setup (~5 minutes)

**Step 1 — Open a Terminal**

Press `Ctrl + Alt + T` or search for "Terminal" in your applications.

**Step 2 — Clone WOS**

```bash
git clone <ask-IT-for-the-url>
cd wos
```

**Step 3 — Run the installer**

```bash
./install.sh
```

The installer will ask you four questions:
- Your full name
- Your work email
- Your manager's full name
- The date you joined the company (e.g. `2024-03-01`)

Your browser will open automatically when it's done.

**Step 4 — Connect GitHub**

Follow the on-screen instructions to connect your GitHub account.
See **Creating your GitHub PAT** below for a step-by-step guide.

---

## Creating your GitHub PAT

A Personal Access Token (PAT) lets WOS read your GitHub activity. WOS **never writes** to GitHub.

1. Visit: https://github.com/settings/tokens/new
2. Give it a name: `WOS Work Tracker`
3. Set expiration: `No expiration` (or 1 year — you'll need to renew it)
4. Under **Scopes**, check:
   - `repo` — to read commits, pull requests and reviews
   - `read:user` — to verify your identity
5. Click **Generate token**
6. Copy the token (it starts with `ghp_`)
7. Paste it into the WOS setup screen

---

## Getting updates

When IT announces a new version, open Terminal and run:

```bash
cd wos
git pull
./update.sh
```

Your work history and config are never affected by updates.

---

## Starting and stopping WOS

WOS starts automatically when you log in.

| Action | Command |
|--------|---------|
| Check status | `systemctl --user status wos` |
| Stop | `systemctl --user stop wos` |
| Start | `systemctl --user start wos` |
| View logs | `journalctl --user -u wos --since today` |

---

## Removing WOS

```bash
./uninstall.sh
```

You will be asked whether to delete your work history.

---

## Troubleshooting

**"Setup incomplete" error on the screen**

Run `./install.sh` from the wos folder and follow the prompts.

**Browser did not open**

Open http://localhost:8080 manually in your browser.

**Port 8080 is already in use**

```bash
# Find what's using it
sudo lsof -i :8080

# Stop that process (replace PID with the number shown)
kill <PID>
```

**WOS is not starting after a reboot**

```bash
systemctl --user start wos
```

**"git: command not found"**

```bash
sudo apt install git
```

Then repeat from Step 2.

**Something else is wrong**

Run this and send the output to IT:

```bash
journalctl --user -u wos --since today
```
>>>>>>> 164a13b (initial release)
