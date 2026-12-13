/**
 * A source of content by digest, made with the opinions of the type file-source of this application.
 *
 * In mode `id` of the protocol, the R9 of a box holds the digest of a content, and the content goes in
 * another place. An opinion of the type file-source gives where to get a file by its id (Hash.type then
 * Hash.value), so it can be that place.
 *
 *   getByDigest(hashType, digest)  asks for the sources of the file, gets the bytes from their links, and gives
 *                                  the first bytes whose digest (made with the hash function of `hashType`) is
 *                                  the one that was asked. It never gives bytes with another digest.
 *   resolve(digest)                getByDigest with blake2b-256, the hash of the protocol (the ContentStore of
 *                                  sigma-reputation-system).
 *   publish(content, digest)       checks that the content is available. It does not make a box: a source needs
 *                                  a link, and the link comes from who publishes the bytes. Use `publishFileSource`
 *                                  (see ./sourceStore.ts) to publish the source, and then the opinion in mode id.
 *                                  If the content is not available, `publish` throws.
 */
import { HASH_ALGORITHM_IDS, computeHash, normalizeHashAlgorithmId } from './hashUtils';
import { fetchFileSourcesByHash, fetchFileSourceDisputes } from './sourceFetch';
import { manifestLinks } from './fileSourceContent';
const BLAKE2B_256 = HASH_ALGORITHM_IDS.blake2b256;
const DEFAULT_MAX_BYTES = 16 * 1024 * 1024;
/**
 * The sources of a file, the best first. The weight of a source is the weight of the opinions that
 * have its opinion id (the same file, link and manifest flag), less the weight of the negative ones.
 */
async function findSourcesByWeight(hashType, digest, explorerUri) {
    const sources = await fetchFileSourcesByHash(digest, explorerUri, hashType);
    const disputes = await fetchFileSourceDisputes(digest, explorerUri, hashType);
    const weight = new Map();
    for (const s of sources) {
        weight.set(s.opinionId, (weight.get(s.opinionId) ?? 0) + s.reputationAmount);
    }
    for (const d of disputes) {
        weight.set(d.opinionId, (weight.get(d.opinionId) ?? 0) - d.reputationAmount);
    }
    const seen = new Set();
    return sources
        .filter((s) => !seen.has(s.opinionId) && seen.add(s.opinionId))
        .sort((a, b) => (weight.get(b.opinionId) ?? 0) - (weight.get(a.opinionId) ?? 0));
}
export function createFileSourceContentStore(options) {
    const find = options.findSources ?? findSourcesByWeight;
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    /** The bytes that a link gives, or null if the link gives no bytes or too many. */
    async function download(link) {
        const get = options.fetch ?? globalThis.fetch;
        const response = await get(link);
        if (!response.ok)
            return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        return bytes.length > maxBytes ? null : bytes;
    }
    /** The bytes of a source: the link, or the links of its manifest, one after the other. */
    async function fetchSource(source) {
        const first = await download(source.source.link);
        if (first === null || !source.source.manifest)
            return first;
        const parts = [];
        let total = 0;
        for (const link of manifestLinks(first)) {
            const part = await download(link);
            if (part === null)
                return null;
            total += part.length;
            if (total > maxBytes)
                return null;
            parts.push(part);
        }
        const bytes = new Uint8Array(total);
        let offset = 0;
        for (const part of parts) {
            bytes.set(part, offset);
            offset += part.length;
        }
        return bytes;
    }
    async function getByDigest(hashType, digest) {
        const type = normalizeHashAlgorithmId(hashType);
        const wanted = digest.trim().toLowerCase();
        // A hash function that this application cannot compute: it cannot verify the bytes, so it gives none.
        if (computeHash(new Uint8Array(), type) === null)
            return null;
        const sources = await find(type, wanted, options.explorerUri);
        const tried = new Set();
        for (const source of sources) {
            const key = `${source.source.manifest}:${source.source.link}`;
            if (tried.has(key))
                continue;
            tried.add(key);
            try {
                const bytes = await fetchSource(source);
                // A false source costs one download: use the bytes only if their digest is the one asked.
                if (bytes !== null && computeHash(bytes, type) === wanted)
                    return bytes;
            }
            catch (e) {
                console.warn(`Could not get the content of ${wanted} from ${source.source.link}`, e);
            }
        }
        return null;
    }
    const resolve = (digest) => getByDigest(BLAKE2B_256, digest);
    return {
        getByDigest,
        resolve,
        async publish(_content, digest) {
            if ((await resolve(digest)) === null) {
                throw new Error(`The content ${digest} is not available: publish a file-source for it (publishFileSource), ` +
                    `wait for its confirmation, and then publish the opinion in mode id.`);
            }
        },
    };
}
