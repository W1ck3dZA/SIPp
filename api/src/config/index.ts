import { readEnv } from './env.js';

export type Limits = {
  max_rate: number;
  max_calls: number;
  max_concurrent: number;
  max_duration_s: number;
  max_parallel_runs: number;
};

export type Config = {
  env: 'development' | 'production' | 'test';
  host: string;
  port: number;
  logLevel: string;
  /** Where the database, media and run folders live. */
  dataDir: string;
  /** The built portal (web/dist), served at /. Empty: no portal. */
  webDir: string;
  /** Seed scenarios and media copied in on first start. */
  seedDir: string;
  sippBin: string;
  /** Certificate and key SIPp presents on TLS; it needs them even as a client. */
  tlsCert: string;
  tlsKey: string;
  /** The address SIPp binds to and puts in SIP and SDP. Empty: SIPp picks the main interface. */
  sipIp: string;
  /** First local SIP port for calling runs; each run slot takes the next one. */
  sipPortBase: number;
  /** First RTP port; each run slot gets a block of 400. */
  mediaPortBase: number;
  /** First SIPp control port; one per run slot. */
  controlPortBase: number;
  adminEmail: string;
  adminPassword: string;
  sessionHours: number;
  limits: Limits;
  /** VoIPmonitor's database, read-only (mysql://user:pass@host:port/voipmonitor). Empty: no call quality. */
  voipmonitorDbUrl: string;
  /** VoIPmonitor's spool, where it keeps each call's pcaps and WAV. */
  voipmonitorSpool: string;
};

/** Read and check the environment once at startup. Throws with every problem listed, so a bad deploy fails fast. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const e = readEnv(source, 'SIPP_API');
  const config: Config = {
    env: e.oneOf('NODE_ENV', ['development', 'production', 'test'], 'development', false),
    host: e.string('HOST', '0.0.0.0'),
    port: e.int('PORT', 3000),
    logLevel: e.string('LOG_LEVEL', 'info'),
    dataDir: e.string('DATA_DIR', './data'),
    webDir: e.string('WEB_DIR', ''),
    seedDir: e.string('SEED_DIR', '..'),
    sippBin: e.string('SIPP_BIN', 'sipp'),
    tlsCert: e.string('TLS_CERT', ''),
    tlsKey: e.string('TLS_KEY', ''),
    sipIp: e.string('SIP_IP', ''),
    sipPortBase: e.int('SIP_PORT_BASE', 15060),
    mediaPortBase: e.int('MEDIA_PORT_BASE', 20000),
    controlPortBase: e.int('CONTROL_PORT_BASE', 8900),
    adminEmail: e.string('ADMIN_EMAIL', ''),
    adminPassword: e.string('ADMIN_PASSWORD', ''),
    sessionHours: e.int('SESSION_HOURS', 12),
    limits: {
      max_rate: e.int('MAX_RATE', 20),
      max_calls: e.int('MAX_CALLS', 1000),
      max_concurrent: e.int('MAX_CONCURRENT', 100),
      max_duration_s: e.int('MAX_DURATION_S', 3600),
      max_parallel_runs: e.int('MAX_PARALLEL_RUNS', 10),
    },
    voipmonitorDbUrl: e.string('VOIPMONITOR_DB_URL', ''),
    voipmonitorSpool: e.string('VOIPMONITOR_SPOOL', '/var/spool/voipmonitor'),
  };
  e.done();
  return config;
}
