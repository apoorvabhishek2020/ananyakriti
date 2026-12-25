# Automatic Instagram Feed Setup (Behold.so + GitHub Actions)

Your website automatically displays up to **10 posts** from `@ananyabeingananya17` in the rolling **`नवका कृति सभ`** filmstrip — with **zero branding**, **unlimited website visitors**, and **no Meta Developer account**.

Behold's free tier returns the latest **6 posts** on each sync. Our script merges new posts with previously archived real posts and keeps the newest **10** (cleaning up older thumbnails automatically), so the strip fills up to 10 naturally as she posts. Because GitHub Actions fetches the Behold JSON URL only **twice a day** (~60 requests/month out of Behold's 1,200/month free limit), visitors never hit Behold directly.

---

## One-time setup

1. In [behold.so](https://behold.so/) (**Free plan**):
   - Connect **`@ananyabeingananya17`** as a **Basic source** (already done!).
   - Click **Add a feed** → select **JSON** feed → pick **6 posts**.
   - Copy the generated `https://feeds.behold.so/...` URL.
2. On GitHub (`apoorvabhishek2020/ananyakriti`):
   - **Settings → Secrets and variables → Actions → New repository secret**
     - Name: `BEHOLD_FEED_URL`
     - Value: paste your `https://feeds.behold.so/...` URL → **Add secret**.
   - **Settings → Actions → General → Workflow permissions** → choose **Read and write permissions** → **Save**.
3. Push your code to `main`, then open the **Actions** tab → **Sync Instagram Feed** → **Run workflow**.
   - Within ~20 seconds it commits `data/instagram.json` and `images/instagram/post-*.webp`, and GitHub Pages updates `https://ananyakriti.art` automatically!

---

## Local test (optional)
```bash
BEHOLD_FEED_URL="https://feeds.behold.so/YOUR_FEED_ID" python3 scripts/fetch_instagram.py
python3 -m http.server 8000
```
Open http://localhost:8000 to verify your real posts before pushing.
