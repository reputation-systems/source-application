export interface FileId {
    /** Hash.type in base 16: the id of the hash function. */
    hashTypeId: string;
    /** Hash.value in base 16: the digest of the bytes of the file. */
    digest: string;
}
/**
 * The bytes of the object of a file-source: Hash.type then Hash.value. The two have the same
 * length (a rule of Hash in celaut.proto).
 */
export declare function fileIdToBytes({ hashTypeId, digest }: FileId): Uint8Array;
/** The hash type and the digest of an object. Null if the object is not Hash.type then Hash.value. */
export declare function fileIdFromBytes(object: Uint8Array): FileId | null;
/**
 * The bytes of a JSON value in the canonical form of RFC 8785 (section 3.2), as text.
 * The names of an object go in the order of their UTF-16 code units. The strings and the
 * numbers go as `JSON.stringify` writes them: the form that the RFC takes from ECMAScript.
 */
export declare function canonicalize(value: unknown): string;
/**
 * True if a text has the syntax of a URI (section 3 of RFC 3986): a scheme, a colon, and then
 * only the characters that a URI can have, where each percent sign starts a pair of base 16 digits.
 */
export declare function isUri(text: string): boolean;
/**
 * True if a browser can open a link without it running code: the schemes `javascript`, `data` and
 * `vbscript` are not safe. A link can have any scheme, so the interface shows an unsafe one as text.
 */
export declare function isSafeHref(link: string): boolean;
export interface FileSourceContent {
    /** The object, in base 16. */
    file: string;
    link: string;
    manifest: boolean;
}
/** The exact bytes of the content of a file-source. */
export declare function encodeFileSourceContent(file: Uint8Array, link: string, manifest: boolean): Uint8Array;
/**
 * Reads the content of a file-source. Null if the bytes are not exactly the canonical form of
 * an object with the members `file`, `link` and `manifest`, with the types that the formal gives.
 */
export declare function decodeFileSourceContent(bytes: Uint8Array): FileSourceContent | null;
/**
 * The URIs of the text of a manifest, in the order of the lines. A reader removes the bytes 9, 13
 * and 32 at the start and at the end of each line, and does not use a line that has no other byte.
 */
export declare function manifestLinks(manifest: Uint8Array): string[];
