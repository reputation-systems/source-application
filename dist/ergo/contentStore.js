import { HASH_ALGORITHM_IDS, computeHash, normalizeHashAlgorithmId } from './hashUtils';
import { fetchFileSourcesByHash } from './sourceFetch';
const BLAKE2B_256 = HASH_ALGORITHM_IDS.blake2b256;
const DEFAULT_MAX_BYTES = 16 * 1024 * 1024;
export function createFileSourceContentStore(options) {
    const find = options.findSources ?? fetchFileSourcesByHash;
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    async function resolve(digest) {
        const wanted = digest.toLowerCase();
        const sources = (await find(wanted, options.explorerUri))
            // Only the sources that use blake2b-256 and a plain link: the digest of R9 is blake2b-256
            .filter((s) => normalizeHashAlgorithmId(s.hashFunctionId || BLAKE2B_256) === BLAKE2B_256)
            .filter((s) => s.source?.urlLink && !s.source.isChunked)
            // The sources with more weight go first
            .sort((a, b) => b.reputationAmount - a.reputationAmount);
        const download = options.fetch ?? globalThis.fetch;
        for (const source of sources) {
            try {
                const response = await download(source.source.urlLink);
                if (!response.ok)
                    continue;
                const bytes = new Uint8Array(await response.arrayBuffer());
                if (bytes.length > maxBytes)
                    continue;
                // A false source costs one download: use the bytes only if their digest is the one asked.
                if (computeHash(bytes, BLAKE2B_256) === wanted)
                    return bytes;
            }
            catch (e) {
                console.warn(`Could not get the content of ${wanted} from ${source.source.urlLink}`, e);
            }
        }
        return null;
    }
    return {
        resolve,
        async publish(_content, digest) {
            if ((await resolve(digest)) === null) {
                throw new Error(`The content ${digest} is not available: add a FILE_SOURCE for it (hash function blake2b-256), ` +
                    `wait for its confirmation, and then publish the opinion in mode id.`);
            }
        },
    };
}
