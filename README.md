# Portfolio

Live at [charandeep.vercel.app](https://charandeep.vercel.app).

A personal portfolio with a project editor built in. Visitors see the site. The owner signs in, presses **Add project**, pastes a GitHub link and saves.

[![The home page: a 3D model of a web application in four layers, next to the words Full stack developer, from the screen to the server](docs/home.png)](https://charandeep.vercel.app)

| Folder | What it is |
| --- | --- |
| `web` | The public site: React, TypeScript, Vite, three.js |
| `studio` | The project editor: Angular, built as a `<project-editor>` web component that loads only when the owner opens it |
| `api` | ASP.NET Core minimal API on .NET 10, with Entity Framework Core and PostgreSQL |
| `api.tests` | Tests that run the real API against a temporary PostgreSQL database |

## Run it

You need Node 22.22 or later, the .NET 10 SDK and Docker.

```sh
npm ci --prefix studio && npm ci --prefix web
docker compose up -d   # starts the database

# Make a password hash, and use the line it prints as Owner__PasswordHash
cd api
dotnet run --no-launch-profile -- hash-password "a long password"
export Owner__PasswordHash='the line it printed'
export DATABASE_URL=postgresql://postgres:postgres@localhost/portfolio
dotnet run --launch-profile http

# In a second terminal
cd web && npm run dev
```

Open http://localhost:5173 and choose **Owner sign-in** under the projects. In PowerShell, set each variable like this: `$env:Owner__PasswordHash = '...'`.

Run the tests with `dotnet test api.tests`.

## Change the content

Name, links, work history and skills are in `web/src/content.ts`. Projects are edited on the site itself. The resume is in `web/public/resume`: replace the PDF and the picture of it together.

## Put it online for free

Three services, each with a free plan. Sign in to all of them with GitHub.

| Service | Runs | On the free plan |
| --- | --- | --- |
| [Neon](https://neon.com) | The PostgreSQL database | Projects you add are kept |
| [Render](https://render.com) | The .NET API, from `Dockerfile` | Sleeps after 15 quiet minutes and takes about a minute to wake |
| [Vercel](https://vercel.com) | The site itself | Doesn't sleep. Personal, non-commercial use only |

1. **Neon:** create a project and copy its connection string. It starts with `postgresql://`.
2. **Render:** choose New, then Web Service (not Blueprint), and pick this repository. Set the language to Docker, the instance type to Free and the health check path to `/health`. Add three environment variables:
   - `DATABASE_URL`: the string from Neon
   - `Owner__PasswordHash`: the line printed by the `hash-password` command above
   - `ASPNETCORE_FORWARDEDHEADERS_ENABLED`: `true`
3. **This repository:** `vercel.json` holds the Render address, `portfolio-j73c.onrender.com`. Change it there if the API moves.
4. **Vercel:** import this repository. `vercel.json` already holds the build settings.

Vercel passes `/api` requests on to Render, so the browser sees one site. It also keeps a copy of the public project list and refreshes it in the background, so visitors see projects even while Render sleeps. That copy can be old, so the site then asks for `/api/projects/latest`, which is never stored, and shows that. If there is no copy yet, the site shows the projects in `web/src/starter.ts` until the API answers.

Never put the database link or password hash in the repository.
