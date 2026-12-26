# Deploying GiftNest

The app is one Node process with no dependencies and no build step. It needs two things from a host:

- a **port** — it reads `PORT` (Render, Railway and Fly set this for you)
- a **writable, persistent folder** for `data/` — set `DATA_DIR` to point at it

Without a persistent folder, gifts and photos are lost whenever the service restarts, redeploys or sleeps. Read the caveat under each option before picking one.

---

## Step 0 — put the code on GitHub

```bash
cd giftnest
git remote add origin https://github.com/<your-username>/giftnest.git
git push -u origin main
```

(Create the empty repo on GitHub first. The zip already contains a git repo with one commit on `main`.)

---

## Option A — Render, free plan (fastest, data is temporary)

1. Sign in at [render.com](https://render.com) → **New → Web Service**.
2. Connect the GitHub repo.
3. Settings:
   - Runtime: **Node**
   - Build command: `npm install`
   - Start command: `node server.js`
   - Instance type: **Free**
4. Create Web Service. After a minute or two you get `https://<name>.onrender.com`.

What you get and what to expect:

- Free web services **spin down after 15 minutes without traffic** and take about a minute to wake on the next visit.
- The free plan has an **ephemeral filesystem**: gifts and uploaded photos are wiped on every redeploy, restart or spin-down. Fine for testing the flow; not for real gifts you want to keep.
- 750 free instance hours per workspace per month.

**Use this for:** trying the live link today.

---

## Option B — Render, paid instance + persistent disk (recommended for real use)

- Paid web service from **$7/month** (0.5 CPU, 512 MB) — never spins down.
- Persistent disk **$0.25 per GB per month** (1 GB is plenty).

Steps:

1. **New → Blueprint**, pick the repo. Render reads `render.yaml` from the project root, which sets the start command, `DATA_DIR=/opt/render/project/src/storage` and a 1 GB disk mounted there.
2. Or do it by hand: create the Web Service as in Option A, pick the **Starter** instance, then **Advanced → Add disk**: mount path `/opt/render/project/src/storage`, size 1 GB, and add the env var `DATA_DIR=/opt/render/project/src/storage`.
3. Deploy. Back up the disk folder now and then (it holds `gifts.json` and `uploads/`).

Note: attaching a disk means brief downtime on each deploy — acceptable here.

---

## Option C — Railway

- Free plan: **$5 of usage each month**, no card, services sleep after 5–10 minutes idle; one volume of 0.5 GB is included.
- Hobby plan: **$5/month** with $5 usage included, services always on.

Steps:

1. [railway.com](https://railway.com) → **New → Deploy from GitHub repo** → pick the repo. Railway detects Node and runs `npm start` (`node server.js`).
2. Add a **Volume** to the service, mount path `/data`.
3. Add the env var `DATA_DIR=/data`.
4. Settings → Networking → **Generate Domain** to get `https://<name>.up.railway.app`.

The included `Dockerfile` also works here if you prefer a container build.

---

## Option D — your own VPS (full control, cheapest at scale)

On a small Ubuntu VPS with Node 20 installed:

```bash
git clone https://github.com/<your-username>/giftnest.git /opt/giftnest
cd /opt/giftnest
# keep data outside the repo folder so a redeploy can't touch it
sudo mkdir -p /var/lib/giftnest
sudo chown -R $USER /var/lib/giftnest
```

Create `/etc/systemd/system/giftnest.service`:

```ini
[Unit]
Description=GiftNest
After=network.target

[Service]
WorkingDirectory=/opt/giftnest
ExecStart=/usr/bin/node server.js
Environment=PORT=3000
Environment=DATA_DIR=/var/lib/giftnest
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now giftnest
```

Then put Caddy in front for HTTPS (it gets a certificate automatically):

```
giftnest.example.com {
    reverse_proxy localhost:3000
}
```

---

## After deploying

- Open `https://<your-domain>/` — the home page should load.
- Make one gift, publish it, and open the share link on your phone over mobile data.
- The builder builds share links from the address bar, so they come out as `https://<your-domain>/g/<id>` automatically.
- The footer and `GET /api/meta` show the version and build time — check it matches what you deployed.
- Copy-link uses the clipboard API, which needs HTTPS; the plain-HTTP fallback still works on `localhost`.

## Backing up

Everything is in `data/` (or `$DATA_DIR`):

```
gifts.json      every gift
uploads/        every uploaded photo
```

Copy that folder to keep your gifts. To move to another host, copy it to the new `DATA_DIR` before the first start.
