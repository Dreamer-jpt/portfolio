# Vishnuraj A — Dynamic Static Portfolio & Admin CMS

A lightweight, zero-backend, database-free **Static Dynamic Portfolio Website** with a built-in browser **Admin CMS Portal**, designed for **GitHub Pages** deployment.

- **Public Portfolio**: `index.html` — loads all sections dynamically from `data/portfolio-data.json` (and applies saved browser `LocalStorage` edits automatically).
- **Admin CMS Portal**: `admin.html` — edit every section, manage drafts, undo/redo, restore version history, replace your profile photo & resume PDF, preview live changes, and export `portfolio-data.json` for GitHub publishing.

---

## Technology Stack

- **HTML5 & CSS3** (Dark glassmorphism design, animated gradients, CSS custom properties)
- **Bootstrap 5.3 & Bootstrap Icons** (via CDN — zero `npm` install required)
- **Vanilla JavaScript** (Modular store + dynamic DOM rendering)
- **Browser LocalStorage** (Drafts, published overrides, version history, undo/redo, contact inbox)
- **JSON Data File** (`data/portfolio-data.json`)

No Node.js, no Express, no MongoDB, no Cloudinary, no environment variables, and no build step required.

---

## Project Structure

```text
portfolio/
├── index.html                        # Public portfolio website
├── admin.html                        # Admin CMS login & dashboard
├── assets/
│   ├── css/
│   │   └── theme.css                 # Dark glassmorphism & accent styling
│   ├── js/
│   │   ├── default-data.js           # Offline file:// fallback matching portfolio-data.json
│   │   ├── store.js                  # LocalStorage state, Draft/Publish, Undo/Redo, History, JSON Import/Export
│   │   ├── public.js                 # Dynamic public renderer + ?preview=true + contact form
│   │   └── admin.js                  # Complete Admin CMS dashboard & CRUD modals
│   ├── images/
│   │   └── profile-photo.jpg         # Extracted actual profile photo
│   └── resume/
│       └── Vishnuraj_A_Resume.pdf    # Uploaded resume PDF
├── data/
│   └── portfolio-data.json           # Central portfolio data source
└── README.md
```

---

## Admin CMS Features (`admin.html`)

- **Simple Admin Login** (Default passcode: `admin123` — changeable under **Website Settings**)
- **Dashboard Overview** with project/skill/certification/internship counts, last published timestamp, and unread inbox count
- **Full Section Editors**:
  - Profile & Photo replacement
  - About Me, Career Objective & Areas of Interest
  - Education (Add / Edit / Delete / Search / Publish toggle)
  - Technical Skills (Add / Edit / Delete / Category filter / Optional proficiency)
  - Projects (Add / Edit / Delete / Reorder / Featured toggle / Thumbnail upload)
  - Internships (Add / Edit / Delete)
  - Certifications (Add / Edit / Delete / Certificate image or PDF upload)
  - Resume PDF (Upload replacement PDF or set path + inline preview)
  - Contact Messages Inbox (Messages saved from the public contact form)
  - Website Settings (Logo, Favicon, Accent Colors, Social Links, Footer Text, Section Visibility toggles)
- **Draft & Publishing Workflow**:
  - **Save Draft** (saves working copy & appends to Version History)
  - **Live Preview** (opens `index.html?preview=true` showing unpublished draft changes)
  - **Publish Changes** (publishes draft to live browser view immediately)
  - **Discard Changes** (reverts draft back to published version)
  - **Undo & Redo** (`Ctrl+Z` / `Ctrl+Y` or toolbar buttons)
  - **Version History** (browse & restore previous snapshots)
- **GitHub JSON Sync**:
  - **Export Website Data** (downloads published `portfolio-data.json`)
  - **Import Website Data** (validates and loads an existing `portfolio-data.json`)

---

## Running Locally

Because browsers restrict `fetch('./data/portfolio-data.json')` over `file://`, serve the `portfolio` folder with any static server:

- **Option 1 (VS Code)**: Install the *Live Server* extension, right-click `index.html`, and click **Open with Live Server**.
- **Option 2 (Python)**:
  ```bash
  cd portfolio
  python -m http.server 8080
  ```
  Then open:
  - Public Site: `http://localhost:8080/index.html`
  - Admin CMS: `http://localhost:8080/admin.html`

---

## Deploying to GitHub Pages

1. Create a new repository on GitHub (for example, `vishnuraj-portfolio`).
2. Upload the entire contents of the `portfolio/` folder (`index.html`, `admin.html`, `assets/`, `data/`, `README.md`) to the root of your repository:
   ```bash
   cd portfolio
   git init
   git add .
   git commit -m "Initial static dynamic portfolio"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. On GitHub, open your repository **Settings → Pages**.
4. Under **Build and deployment**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `/(root)`
5. Click **Save**. Within 1–2 minutes your site will be live at:
   `https://<your-username>.github.io/<your-repo>/`

---

## How to Publish Admin Edits Globally via GitHub

Edits made in `admin.html` are saved in your browser's **LocalStorage** so you can draft, preview, and test immediately. To make those changes visible to all visitors on GitHub Pages:

1. Open `admin.html` and click **Publish Changes**.
2. Click **Export Website Data** to download the updated `portfolio-data.json`.
3. Replace `data/portfolio-data.json` in your repository with the downloaded file.
4. Commit and push to GitHub:
   ```bash
   git add data/portfolio-data.json
   git commit -m "Update portfolio content"
   git push origin main
   ```
5. GitHub Pages automatically deploys the updated `portfolio-data.json` for everyone.
