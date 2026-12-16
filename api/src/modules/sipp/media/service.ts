import { ApiError, ValidationError, newId, toIso } from '../../../core/api.js';
import type { Codec } from '../scenarios/types.js';
import type { MediaFiles } from './files.js';
import type { Media, MediaRepository } from './repository.js';

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.(wav|pcap)$/i;
const MAX_BYTES = 20 * 1024 * 1024;
const invalid = (field: string, rule: string, message: string) =>
  new ValidationError({ [field]: { [rule]: { message } } });

const NAME_RULE = 'Use a file name ending in .wav or .pcap, with letters, numbers, dots, - or _';

function checkUpload(repo: MediaRepository, name: string, content: Buffer | string): void {
  if (!NAME.test(name)) throw invalid('name', 'pattern', NAME_RULE);
  if (repo.byName(name)) throw invalid('name', 'unique', 'A file with this name already exists');
  if (Buffer.isBuffer(content) && (content.length === 0 || content.length > MAX_BYTES)) {
    throw invalid('content_base64', 'maxLength', 'Upload a file of up to 20 MB');
  }
}

/** The media library: audio SIPp can play, as WAV (converted on upload) or pcap (played as captured). */
export function createMediaService(repo: MediaRepository, files: MediaFiles) {
  const find = (id: string) => {
    const m = repo.get(id);
    if (!m) throw new ApiError(404, 'bad identifier', { media_id: id });
    return m;
  };

  return {
    list: () => repo.list(),
    get: find,

    async create(name: string, content: Buffer | string): Promise<Media> {
      checkUpload(repo, name, content);
      const kind = name.toLowerCase().endsWith('.pcap') ? 'pcap' : 'wav';
      const size = await files.store(name, kind, content);
      const media: Media = { id: newId(), name, kind, size, created: toIso(new Date()) };
      repo.insert(media);
      return media;
    },

    remove(id: string): Media {
      const media = find(id);
      const users = repo.usedBy(media.name);
      if (users.length)
        throw new ApiError(409, 'conflicting documents', { media_id: id, used_by: users });
      files.remove(media.name);
      repo.remove(id);
      return media;
    },

    /** For the compiler: where a run finds a named file. Undefined when there is no such media. */
    resolve(name: string, codec: Codec) {
      const media = repo.byName(name);
      return media && { path: files.path(media.name, media.kind, codec), kind: media.kind };
    },
  };
}

export type MediaService = ReturnType<typeof createMediaService>;
