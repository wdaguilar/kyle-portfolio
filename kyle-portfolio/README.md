# Kyle Valdez — Portfolio

A static portfolio site with a built-in editor at **/admin**.
All the text, skills, jobs and projects live in `content.json`. When Kyle saves in the editor, the change is committed to this GitHub repo and Vercel redeploys the site automatically (about a minute).

- Light / dark mode follows the visitor's device setting automatically. The moon/sun button in the nav lets a visitor override it.
- No build step and no dependencies. Plain HTML, CSS and JavaScript, plus three small Vercel functions in `/api`.

## One-time setup (about 10 minutes)

### 1. Put the files on GitHub
1. Create a new GitHub repository, e.g. `kyle-portfolio` (private is fine).
2. Upload everything in this folder to it (drag and drop on GitHub's "Add file → Upload files" works), on the `main` branch.

### 2. Create a GitHub token for the editor
The editor needs permission to save changes to the repo.
1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** "Only select repositories" → pick the portfolio repo.
3. **Permissions → Repository permissions → Contents:** **Read and write**.
4. Set an expiration (e.g. 1 year). Generate and copy the token (starts with `github_pat_`).

### 3. Deploy on Vercel
1. On vercel.com: **Add New → Project → Import** the GitHub repo.
2. Framework preset: **Other**. Leave the build settings empty.
3. Before clicking Deploy, open **Environment Variables** and add:

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | The password Kyle will use at /admin (make it long) |
| `GITHUB_TOKEN` | The token from step 2 |
| `GITHUB_REPO` | `your-github-username/kyle-portfolio` |
| `GITHUB_BRANCH` | `main` |
| `SESSION_SECRET` | Any long random text (e.g. 40+ random characters) |

4. Click **Deploy**. (If you add or change variables later, redeploy for them to take effect.)

## Editing the site (for Kyle)

1. Go to `https://<your-site>/admin` and sign in with the admin password.
2. Open a section and edit:
   - **Skills:** add a group with **+ Add skill**, or type new skills (one per line) in an existing group.
   - **Projects:** **+ Add project**, fill in the name, tools and description, then **Upload image** for a dashboard screenshot (images are resized automatically). Add a link if the project is online.
   - **Experience, Education, Training:** add, remove and reorder with ↑ ↓.
   - **Basics & contact:** headline, intro, email, phone, and **Upload PDF** to replace the CV.
3. Press **Save changes**. The live site updates in about a minute.

Tip: when uploading several screenshots, save after every two or three, so each save stays small.

## Files

```
index.html          the portfolio page
content.json        all editable content
assets/             styles.css, app.js (renders content), icons.js, favicon.svg
uploads/            CV and project screenshots
admin/              the editor (index.html, admin.js, admin.css)
api/login.js        checks the admin password, issues an 8-hour session
api/content.js      loads the latest content.json from GitHub for the editor
api/save.js         commits content.json + uploaded files to GitHub in one commit
```

You can also edit `content.json` directly on GitHub; any commit triggers a redeploy.
