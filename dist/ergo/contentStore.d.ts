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
export declare function createFileSourceContentStore(options: FileSourceContentStoreOptions): ContentStore;
