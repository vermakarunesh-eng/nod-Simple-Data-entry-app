# Data Entry Admin App

Node + React app for saving records with:

- Name
- Date of Birth
- Job Title
- Notes

Records are stored locally in `data/records.json`.

## Run

```powershell
node server.js
```

Open:

```text
http://127.0.0.1:3000
```

## API

- `GET /api/records` lists records.
- `POST /api/records` creates a record.
- `DELETE /api/records/:id` deletes a record.

The React interface includes:

- Entry Form tab
- Admin Dashboard tab
- Search
- Refresh
- Delete
# nod-Simple-Data-entry-app
