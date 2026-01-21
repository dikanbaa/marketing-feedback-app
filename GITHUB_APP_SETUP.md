# GitHub App Setup for moodysanalytics

These steps configure a GitHub App that creates issues on behalf of the app, not a personal user.

## 1) Create the app

1. Go to `https://github.com/organizations/moodysanalytics/settings/apps`.
2. Select **New GitHub App**.
3. Fill out the form:
   - **GitHub App name**: `Pulse Issue Reporter` (or your preferred name)
   - **Homepage URL**: your Pulse base URL (required by GitHub)
   - **Webhook**: leave disabled (no URL needed)
4. **Repository permissions**:
   - **Issues**: Read & write
   - **Metadata**: Read
5. **Organization permissions**: none
6. **Subscribe to events**: none
7. Save the app.

## 2) Generate a private key

1. Open the app settings page you just created.
2. In **Private keys**, select **Generate a private key**.
3. Download the `.pem` file.

## 3) Install the app on repos

1. In the app settings, select **Install App**.
2. Choose the `moodysanalytics` organization.
3. Select **Only select repositories** and pick the repos you want to receive issues.
4. Complete the installation.
5. Copy the installation ID:
   - Open the installation page and look at the URL, it ends with `/installations/<id>`.

## 4) Configure environment variables

Add these to `.env`:

```
GITHUB_APP_ID="your-app-id"
GITHUB_APP_INSTALLATION_ID="your-installation-id"
GITHUB_APP_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
```

If your env loader does not accept multi-line values, use `\n` for newlines as shown above.

## 5) Verify

1. Restart the app.
2. Go to **Admin → Platforms → Edit platform**.
3. Add a repo in `owner/repo` format.
4. Move a feedback item to **Planned** and confirm a GitHub issue is created.
