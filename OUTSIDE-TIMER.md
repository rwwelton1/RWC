# Running the background jobs from an outside timer

GitHub's own schedule often runs hours late, so today the jobs run in a loop that restarts
itself (notify.yml). A free outside timer is steadier: it starts one short pass every
5 minutes (pass.yml), and nothing has to keep itself alive.

You need two things, both in your own accounts.

## 1. A GitHub token that can start the pass

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens →
   Generate new token.
2. Name it "Scorecery timer". Repository access: Only select repositories → RWC.
3. Permissions → Repository → Actions: Read and write. Nothing else.
4. Generate, and copy the token (you only see it once).

## 2. A free timer at cron-job.org

1. Make a free account at cron-job.org and create a cron job:
   - URL: `https://api.github.com/repos/rwwelton1/RWC/actions/workflows/pass.yml/dispatches`
   - Schedule: every 5 minutes
   - Advanced → Request method: POST
   - Headers:
     - `Authorization: Bearer <your token>`
     - `Accept: application/vnd.github+json`
     - `Content-Type: application/json`
   - Request body: `{"ref":"main"}`
2. Save. GitHub answers each start with "204 No Content", which means it worked.

## 3. Switch over

1. GitHub → Actions → Scorecery notifications → "..." → Disable workflow. The loop stops
   within 5 minutes. (pass.yml skips itself while the loop is still on, so alerts never go
   out twice.)
2. Within 10 minutes, Actions shows "Scorecery single pass" runs every 5 minutes, and the
   owner's Me tab (Settings → Background jobs) shows the jobs running.

To go back: turn the timer off at cron-job.org and enable "Scorecery notifications" again.
