/**
 * A source of content by digest, made with the FILE_SOURCE boxes of this application.
 *
 * In mode `id`, the R9 of a box of the reputation proof holds the digest of a content, and the content goes in
 * another place. A FILE_SOURCE box gives where to download a file by its digest, so it can be that place:
 *
 *   resolve(digest)  asks for the FILE_SOURCE boxes of the digest, downloads the file from their links, and gives
 *                    the first bytes whose blake2b-256 digest is the one that was asked.
 *   publish(...)     checks that the content is available. It does not make a box. A FILE_SOURCE box spends the
 *                    profile box of the author, so a second transaction made from the same profile box before
 *                    the first one is confirmed would fail. The author first uploads the file and adds its
 *                    FILE_SOURCE (hash function blake2b-256), waits for the confirmation, and then makes the
 *                    opinion in mode id. If the content is not available, `publish` throws.
 */
import type { ContentStore } from 'reputation-system';
import { HASH_ALGORITHM_IDS, computeHash, normalizeHashAlgorithmId } from './hashUtils';
import { fetchFileSourcesByHash } from './sourceFetch';
import type { FileSource } from './sourceObject';

export interface FileSourceContentStoreOptions {
    explorerUri: string;
    /** Gives the FILE_SOURCE boxes of a digest. Default: `fetchFileSourcesByHash`. */
    findSources?: (digest: string, explorerUri: string) => Promise<FileSource[]>;
    /** Downloads a link. Default: the `fetch` of the platform. */
    fetch?: typeof fetch;
    /** The most bytes that the store downloads for one content. Default: 16 MiB. */
    maxBytes?: number;
}

const BLAKE2B_256 = HASH_ALGORITHM_IDS.blake2b256;
const DEFAULT_MAX_BYTES = 16 * 1024 * 1024;

export function createFileSourceContentStore(options: FileSourceContentStoreOptions): ContentStore {
    const find = options.findSources ?? fetchFileSourcesByHash;
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;

    async function resolve(digest: string): Promise<Uint8Array | null> {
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
                if (!response.ok) continue;
                const bytes = new Uint8Array(await response.arrayBuffer());
                if (bytes.length > maxBytes) continue;
                // A false source costs one download: use the bytes only if their digest is the one asked.
                if (computeHash(bytes, BLAKE2B_256) === wanted) return bytes;
            } catch (e) {
                console.warn(`Could not get the content of ${wanted} from ${source.source.urlLink}`, e);
            }
        }
        return null;
    }

    return {
        resolve,
        async publish(_content: Uint8Array, digest: string): Promise<void> {
            if ((await resolve(digest)) === null) {
                throw new Error(
                    `The content ${digest} is not available: add a FILE_SOURCE for it (hash function blake2b-256), ` +
                        `wait for its confirmation, and then publish the opinion in mode id.`
                );
            }
        },
    };
}
