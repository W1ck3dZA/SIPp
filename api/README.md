# sipp-api

The API behind Ladder, the SIPp harness portal. It signs people in, stores scenarios and media, starts and stops SIPp runs (calling out or answering), and reads SIPp's logs into calls, SIP ladders and statistics. It also serves the built portal. Callers are the portal and anyone scripting runs with an auth token.

## Run it locally

```bash
cp .env.example .env    # set SIPP_API_ADMIN_PASSWORD; SIPP_API_SIPP_BIN if sipp is not on PATH
npm install
npm run dev
```

SIPp 3.8 and ffmpeg must be installed. The root `Dockerfile` builds an image with both.

## Scripts

| Script      | What it does                                    |
| ----------- | ----------------------------------------------- |
| `dev`       | Run with reload                                 |
| `build`     | Compile to `dist/`                              |
| `start`     | Run the compiled server                         |
| `test`      | Run the tests (Vitest, with a fake SIPp engine) |
| `lint`      | Lint, plus the file-size check                  |
| `format`    | Format the code                                 |
| `typecheck` | Type-check without emitting                     |

## API

Routes follow the api-design standard: `X-Auth-Token`, the response envelope, `/v2/accounts/{ACCOUNT_ID}/sipp/...`, `PUT` to create, key paging, 32-hex ids and ISO UTC times. The OpenAPI document is served at `/v2/sipp/openapi.json`, and a test checks every route is in it.

| Resource      | What                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------- |
| `users`       | The team. Roles are `admin` and `user`; the last admin cannot be removed or demoted.      |
| `scenarios`   | Steps or XML, with the XML SIPp runs.                                                     |
| `media`       | Uploaded audio, converted to 8 kHz G.711.                                                 |
| `credentials` | SIP digest logins. The password is write-only and stored for SIPp (`-au`, `-ap`).         |
| `lists`       | CSV lists, sent as text in `data.csv`, written as SIPp's injection file (`-inf`) per run. |
| `runs`        | Start (`PUT`), stop, and read calls, a call's messages and the logs.                      |

## Layout

The node-api layout from the project-structure skill. The SIPp product lives in `src/modules/sipp/<resource>/`; the run engine (argument building, the SIPp process, log parsers) is in `src/modules/sipp/runs/engine/`. The database is SQLite through `node:sqlite`; its startup warning is silenced with `--disable-warning=ExperimentalWarning`.

Logins and lists are stored in the SQLite database in the data volume, passwords included, because SIPp needs them as plain text. Keep the data volume private to the lab VM.

## Configuration

Every variable is listed in `.env.example`. With no users in the database, the server will not start unless `SIPP_API_ADMIN_EMAIL` and `SIPP_API_ADMIN_PASSWORD` are set.

## Deploy

As a Docker container on a lab VM, from the repo root's `Dockerfile` and `compose.yaml` (see the root README). This replaces the scaffold's systemd unit and Ansible role, because the harness needs SIPp built with TLS and pcap and runs on host networking.
