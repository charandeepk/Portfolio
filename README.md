# Portfolio

A personal portfolio with a project editor built in. Visitors see the site. The owner signs in, presses **Add project**, pastes a GitHub link and saves.

| Folder | What it is |
| --- | --- |
| `web` | The public site: React, TypeScript, Vite, three.js |
| `studio` | The project editor: Angular, built as a `<project-editor>` web component that loads only when the owner opens it |
| `api` | ASP.NET Core minimal API on .NET 10, with Entity Framework Core and SQLite |
| `api.tests` | Tests that run the real API against a temporary database |

## Run it

You need Node 22.22 or later and the .NET 10 SDK.

```sh
npm ci --prefix studio && npm ci --prefix web

# Make a password hash, and use the line it prints as Owner__PasswordHash
cd api
dotnet run --no-launch-profile -- hash-password "a long password"
export Owner__PasswordHash="the line it printed"
dotnet run --launch-profile http

# In a second terminal
cd web && npm run dev
```

Open http://localhost:5173 and choose **Owner sign-in** under the projects. In PowerShell, set the variable with `$env:Owner__PasswordHash = "..."`.

Run the tests with `dotnet test api.tests`.

## Change the content

Name, links, work history and skills are in `web/src/content.ts`.. Projects are edited on the site itself.

## Put it online

`docker build -t portfolio .` makes one image that serves everything on port 8080. The host needs:

- `Owner__PasswordHash` set as a secret. Without it, nobody can sign in.
- A persistent disk mounted at `/data`, writable by the container's user. It holds the database and sign-in keys.
- HTTPS, because the sign-in cookie is sent over HTTPS only. Behind a proxy, set `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` so sign-in limits apply per visitor.
- One running copy, because SQLite is a single file.
