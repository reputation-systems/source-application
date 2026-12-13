import type { FileSource } from './sourceObject';
/** A source of content by digest. It has the same `resolve` and `publish` as the ContentStore of sigma-reputation-system. */
export interface ContentStore {
    /**
     * The bytes with a digest, or null if the store does not have them. The digest is in base 16 and
     * `hashType` is the id of the hash function (HASH(EMPTY_INPUT)), in base 16. The store verifies the
     * digest of the bytes before it gives them.
     */
    getByDigest(hashType: string, digest: string): Promise<Uint8Array | null>;
    /** The bytes with a blake2b-256 digest, or null. */
    resolve(digest: string): Promise<Uint8Array | null>;
    /** Checks that the content is available (see above). */
    publish(content: Uint8Array, digest: string): Promise<void>;
}
export interface FileSourceContentStoreOptions {
    explorerUri: string;
    /**
     * Gives the sources of a file, the best first. Default: the sources of the file, ordered by the
     * weight of their opinions less the weight of the negative ones.
     */
    findSources?: (hashType: string, digest: string, explorerUri: string) => Promise<FileSource[]>;
    /** Downloads a link. Default: the `fetch` of the platform. */
    fetch?: typeof fetch;
    /** The most bytes that the store downloads for one content. Default: 16 MiB. */
    maxBytes?: number;
}
export declare function createFileSourceContentStore(options: FileSourceContentStoreOptions): ContentStore;
