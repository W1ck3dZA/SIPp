# Ladder

The SIPp harness: SIPp with a web portal for building and running SIP test calls from a lab VM. The harness handles both sides of a call: it can place calls to any host (UAC), and it can answer calls on a port (UAS) so a PBX or carrier can call it. An answering run also replies 200 OK to OPTIONS pings (and INFO, NOTIFY and UPDATE) that arrive outside a call, so a PBX can keep the carrier pointing at it marked as up. Those pings are counted on their own and never as calls.

- **Scenarios:** build them as steps (send INVITE, expect 200, play audio, pause, hang up) or write SIPp XML directly. Scenarios built from steps show the XML they produce. Steps can branch: **Chance** sends a share of calls to a label, **Go to** jumps, and **Wait for request** can give up after a fixed or random time and go to a label. The built-in **Carrier simulator** uses these to behave like the carrier call simulator: it answers 40% of calls after 1 to 2 seconds and hangs up after 32 to 52 seconds of talk, and fails the rest with 486, 603 or 503 (12% each) or 480 (24%). New built-in templates are added once to installs that already exist, so one the team deleted stays deleted.
- **Runs:** pick a scenario, a target or listening port, a rate and a call count. The run page shows live progress, each call with its SIP ladder and full messages, final response codes, why calls failed, SIPp's own output, and the exact command so you can repeat it in a terminal.
- **Logins:** SIP digest usernames and passwords, shared by the team. A run picks one to answer 401 and 407 challenges, for calls and registrations. Passwords are never shown again after saving, only their last characters, and the command on the run page shows them as `********`.
- **Lists:** upload a CSV (or paste rows) and a run uses one row per call, in order or at random. Columns named `number`, `caller`, `username` and `password` fill those in, so one run can call many numbers or register many extensions. Every column is also `[field0]`, `[field1]` and on for XML scenarios.
- **SIP domain:** an optional domain (realm) per run, used in request URIs, To and From, and for the digest `uri`, for PBXs that expect their own domain rather than an IP address.
- **Media:** upload audio. It is converted to 8 kHz G.711 (A-law or µ-law) for SIPp to play as RTP.
- **Team:** sign-in accounts with two roles. Admins manage people; users build and run.

The XML scenarios and audio that used to live at the top of this repo are in `scenarios/imported/` and `media/`, and are loaded into the portal on first start.

## Run it on a lab VM

```bash
cp .env.example .env    # set SIPP_API_SIP_IP to the VM's address and the first admin's password
docker compose up -d --build
```

Then open `http://<vm>:3000` and sign in as the admin from `.env`. Change that password under My account.

On a VM with a public address, keep the API off the internet: set `SIPP_API_HOST=127.0.0.1` in `.env` and put a reverse proxy with TLS in front (Caddy: `<hostname> { reverse_proxy 127.0.0.1:3000 { flush_interval -1 } }`, so live run updates arrive at once). Firewall SIPp's control ports (UDP from 8900): they accept commands such as quit.

The container uses **host networking**. SIPp has to send and receive SIP and RTP on the VM's own address, on ports chosen for each run, and write that address into Via, Contact and SDP. Behind a Docker bridge it would be hidden by NAT. Because of this, the service joins no Docker network, which is an intended exception to our usual `local-bridge` rule.

Ports used on the VM:

| What | Port |
| --- | --- |
| Portal and API | `SIPP_API_PORT`, default 3000 |
| SIP, per run | 15060 + slot (or the listening port you choose for a UAS run) |
| RTP, per run | from 20000, 400 ports per slot; each call gets its own pair, reused in turn |
| SIPp control, per run | 8900 + slot |

Data (the database, run folders with SIPp's logs, uploaded media and a self-signed TLS certificate for TLS calls) is kept in the `sipp-harness-data` volume.

**Warning:** calls go to whatever host you give. If that host routes to a carrier or a public number, the calls are real and can be billed. The portal says so beside the Start button. Never point load at production.

## Call quality with VoIPmonitor

Ladder can show each call's quality (MOS, packet loss and jitter, each way), play its recording, and download its SIP and RTP as one pcap. These come from a [VoIPmonitor](https://www.voipmonitor.org/) sniffer on the same VM: the free sniffer with its MariaDB, without the paid GUI. Ladder only reads them.

1. Run the sniffer and its MariaDB on the VM. In `voipmonitor.conf`, sniff `lo` as well as the main interface (calls from one run to another stay on the VM), set `saveaudio = wav`, `saveaudio_stereo = yes`, `savesip = yes`, `savertp = yes`, and `pcap_dump_zip_rtp = no` (Ladder merges plain pcaps only).
2. Give Ladder a read-only login: `CREATE USER 'ladder'@'%' IDENTIFIED BY '…'; GRANT SELECT ON voipmonitor.* TO 'ladder'@'%';`
3. In `.env`: `SIPP_API_VOIPMONITOR_DB_URL=mysql://ladder:<password>@127.0.0.1:3306/voipmonitor`.
4. Mount the spool read-only, in a `compose.override.yaml` beside `compose.yaml`:

   ```yaml
   services:
     harness:
       volumes:
         - /var/spool/voipmonitor:/var/spool/voipmonitor:ro
   ```

Calls are matched to VoIPmonitor's records by Call-ID. Each run tags its Call-IDs with the run's id (`-cid_str`), so calls from different runs never share one. VoIPmonitor writes a call's record a few seconds after it ends. With no database set, the quality cards are hidden; if the database cannot be read, the pages still load and say so.

## Layout

| Folder | What |
| --- | --- |
| `api/` | The API (Fastify, TypeScript, SQLite). It runs SIPp, reads its logs and serves the portal. See `api/README.md`. |
| `web/` | The portal (React, Vite, TypeScript). |
| `scenarios/imported/` | SIPp XML scenarios loaded on first start. |
| `media/` | Audio and pcap files loaded on first start. |
| `docker/` | The container's start script. |
| `Dockerfile`, `compose.yaml` | Builds SIPp 3.8.0 from its release (TLS and pcap play), the portal and the API, in one image. |

## Work on it

```bash
cd api && cp .env.example .env && npm install && npm run dev     # API on :3000, needs sipp and ffmpeg on PATH
cd web && npm install && npm run dev                              # portal on :5173, proxies /v2 to the API
```

Both have `lint`, `typecheck`, `format` and `build` scripts; the API also has `test`.

## Next

Planned for a second phase: a Load tests area (busybox), DTMF steps, and comparing two runs.
