import { create_opinion } from 'sigma-reputation-system';
import { type ReputationProof } from 'sigma-reputation-system';
import { type FileSource, type SourceEntry } from './sourceObject';
/** The signer of the transaction. Default: the wallet of the browser (Nautilus). */
type Signer = Parameters<typeof create_opinion>[8];
/**
 * Creates a user profile box (same as forum): the reserve box of a new reputation proof,
 * with the type `proof-description`.
 */
export declare function createProfileBox(explorerUri: string): Promise<string>;
/**
 * Add a new FILE_SOURCE box: a positive opinion of the type file-source.
 * R5 is the id of the file (Hash.type then Hash.value), and R9 is the content in the canonical
 * form of RFC 8785 (the members file, link and manifest).
 *
 * @param fileHash - The digest of the file (Hash.value), in base 16
 * @param hashFunctionId - ID of the hash function used (HASH(EMPTY_INPUT), Hash.type). Default: blake2b-256.
 * @param sourceEntry - The link and the manifest flag
 * @param proof - User's reputation proof
 * @param explorerUri - Explorer API endpoint
 * @param signer - The signer of the transaction. Default: the wallet of the browser.
 */
export declare function addFileSource(fileHash: string, hashFunctionId: string, sourceEntry: SourceEntry, proof: ReputationProof | null, explorerUri: string, signer?: Signer): Promise<string>;
/**
 * Publish a source of a content that the caller has: the file-source of the digest of the bytes,
 * with the link where the publisher put them. The registry uses this to give the content of an
 * opinion in mode id.
 *
 * The caller puts the bytes at the link first. If `manifest` is true, the link gives a text with one
 * URI on each line, and the bytes are the bytes of each URI in the order of the lines.
 *
 * @returns The ID of the transaction.
 */
export declare function publishFileSource(content: Uint8Array, link: string, proof: ReputationProof | null, explorerUri: string, options?: {
    manifest?: boolean;
    hashFunctionId?: string;
    signer?: Signer;
}): Promise<string>;
/**
 * Update a FILE_SOURCE box (spend old, create new with the same file and a new link).
 * The old box must be owned by the current user. The content changes, so the new box has
 * another opinion id: it is another claim about the same file.
 *
 * @param oldBoxId - Box ID of the existing FILE_SOURCE to update
 * @param newSourceEntry - New link and manifest flag
 * @param proof - User's reputation proof
 * @param explorerUri - Explorer API endpoint
 */
export declare function updateFileSource(oldBoxId: string, newSourceEntry: SourceEntry, proof: ReputationProof | null, explorerUri: string): Promise<string>;
/**
 * Confirm a FILE_SOURCE box.
 * Creates a new FILE_SOURCE box with the same file and content: it has the same opinion id, so
 * a reader adds its weight to the weight of the source.
 */
export declare function confirmSource(fileHash: string, hashFunctionId: string, sourceEntry: SourceEntry, proof: ReputationProof | null, currentSources: FileSource[], explorerUri: string): Promise<string>;
/**
 * Dispute a FILE_SOURCE: a negative opinion of the type file-source with the same object and the
 * same content. It says that the place does not give the file. It has the opinion id of the source.
 */
export declare function disputeFileSource(source: FileSource, proof: ReputationProof | null, explorerUri: string): Promise<string>;
/**
 * Mark a source URL as unavailable.
 * Creates an UNAVAILABLE_SOURCE box with R5=the URI as UTF-8 bytes, a negative opinion, and no content.
 */
export declare function markUnavailableSource(sourceUrl: string, proof: ReputationProof | null, explorerUri: string): Promise<string>;
/**
 * Trust or distrust a profile.
 * Creates a `source-proof-opinion` box with R5=the id of the proof (32 bytes), R8=isTrusted.
 */
export declare function trustProfile(profileTokenId: string, isTrusted: boolean, proof: ReputationProof | null, explorerUri: string): Promise<string>;
export {};
