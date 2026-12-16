import { join } from 'node:path';
import type { Run } from '../types.js';
import { buildArgs, commandLine, MEDIA_BLOCK, type EngineOptions, type Ports } from './args.js';
import { spawnRun, stopProcess, type ExitResult, type Live } from './process.js';

export type { ExitResult } from './process.js';
/** What a run writes before SIPp starts, and the login's password, which only SIPp's arguments carry. */
export type RunFiles = { xml: string; inject?: string; password?: string };
export type EngineConfig = EngineOptions & {
  bin: string;
  runsDir: string;
  sipPortBase: number;
  mediaPortBase: number;
  controlPortBase: number;
};

/** Starts and stops SIPp processes. One slot per run: its own SIP, RTP and control ports. */
export function createEngine(cfg: EngineConfig) {
  const live = new Map<string, Live>();
  const dir = (id: string) => join(cfg.runsDir, id);
  const ports = (slot: number): Ports => ({
    sip: cfg.sipPortBase + slot,
    media: cfg.mediaPortBase + slot * MEDIA_BLOCK,
    control: cfg.controlPortBase + slot,
  });

  const stop = (id: string): boolean => {
    const entry = live.get(id);
    if (entry && !entry.stopRequested) stopProcess(entry);
    return Boolean(entry);
  };

  return {
    dir,
    isLive: (id: string) => live.has(id),
    count: () => live.size,
    command: (run: Pick<Run, 'role' | 'settings' | 'slot'>) =>
      commandLine('sipp', buildArgs(run, ports(run.slot), cfg)),

    /** Write the scenario (and list), start SIPp in the run's folder, and call onExit once it ends. */
    start(run: Run, files: RunFiles, onExit: (r: ExitResult) => void): void {
      const args = buildArgs(run, ports(run.slot), cfg, files.password);
      live.set(
        run.id,
        spawnRun({ bin: cfg.bin, args, dir: dir(run.id), ...files }, (result) => {
          live.delete(run.id);
          onExit(result);
        }),
      );
    },

    /** Ask SIPp to stop placing calls and finish the ones in progress; force it if it hasn't ended in time. */
    stop,
    stopAll: () => [...live.keys()].filter(stop).length,
  };
}

export type Engine = ReturnType<typeof createEngine>;
