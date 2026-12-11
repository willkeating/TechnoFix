# TechnoFix

Team 16's final roadside repair application. The application uses React, Tailwind CSS, and Vite with a Python API and MongoDB.

## Run the packaged website

Build the frontend before starting the Python server. The compiled frontend will be generated in dist/. Start a local MongoDB server, or set `MONGODB_URI` to your MongoDB connection string. Then open a terminal in this folder:

```powershell
npm install
npm run build
python -m pip install -r requirements.txt
python server.py
```

Open http://127.0.0.1:8787. For populated search results, enter **Shirwal**, **412801**, **Albany, NY**, or **12203**. Try **Pune** for an empty result. Use the seeded Raj Auto Care account described below to demonstrate a mechanic response.

## Develop with Vite

Requires Node.js 22+, Python 3.11+, and MongoDB. Start MongoDB on localhost or set `MONGODB_URI` for an existing instance. The database name defaults to `technofix`.

```powershell
npm install
python -m pip install -r requirements.txt
python server.py
```

In a second terminal:

```powershell
npm run dev
```

Open http://127.0.0.1:5173. The API listens on port 8787. Run `npm run build` to build the frontend or `npm run preview` to serve the build alongside the running API.

On the homepage, Share location opens mechanic search, Describe the problem starts a request draft, and Get help searches from the current city or ZIP entry. Guests can browse and draft, then sign in as a driver to submit. Try Shirwal or 412801. Select Raj Auto Care, enter repair details, and send the request. To respond, sign out and log in as `raj@technofix.test` with `DemoRepair42!`. Sign back in as the driver to verify the saved decision. MongoDB stores accounts, profiles, sessions, and repair requests. Set `TECHNOFIX_DB` before launching Python to use a separate database.

Manual search covers a small offline set of demo locations. Pune demonstrates an empty result on a fresh database. Browser location also works with permission and searches within 15 km of the supplied coordinates.

### Portable tools on the original Windows workspace

The portable tools in `.bootstrap/` are specific to the original development machine. Use the packaged instructions above on a teammate's machine. On the original workspace, start the portable MongoDB server:

```powershell
New-Item -ItemType Directory -Force .bootstrap/mongo-data | Out-Null
& .\.bootstrap\mongodb\mongodb-win32-x86_64-windows-8.0.15\bin\mongod.exe --dbpath .bootstrap/mongo-data --bind_ip 127.0.0.1
```

Start the Python API in a second terminal:

```powershell
$env:PYTHONPATH = "$PWD\.bootstrap\python"
python server.py
```

Start the frontend in a third terminal:

```powershell
& .\.bootstrap\official\node-v24.19.0-win-x64\node.exe node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort
```

### Open the last successful build without Vite

If Windows Application Control blocks Vite and this workspace has a `dist/` build, start MongoDB and the Python API using the first two terminals above. Open http://127.0.0.1:8787. Python serves that build and its API from the same address. Later source edits appear there after a successful Vite build.

## Import an older SQLite database

With MongoDB running, set `TECHNOFIX_DB` to an empty database name and run `python -m scripts.migrate_sqlite technofix.sqlite3` before starting the API. The original file stays intact. Existing users sign in again after migration.

## Verify and record

With the site running and Microsoft Edge installed, run `node scripts/demo.mjs`. For the packaged Python-hosted site, set `TECHNOFIX_URL=http://127.0.0.1:8787` in your shell first. Set `TECHNOFIX_BROWSER=chrome` to run in Chrome. To generate the annotated video, install Playwright's recording dependency with `npx playwright install ffmpeg` and run `node scripts/demo.mjs --record`.
