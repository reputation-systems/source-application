/**
 * The object and the content of an opinion of the type `file-source`
 * (see `../descriptors/file-source.descriptor`).
 *
 * The object is the id of a file: Hash.type then Hash.value, in bytes (celaut.proto).
 *
 * The content is a JSON object in the canonical form of RFC 8785 with the members `file`
 * (the object, in base 16), `link` (a URI of RFC 3986) and `manifest` (true or false).
 * A writer gives these exact bytes. A reader that gets bytes of another form does not use
 * them: the id of an opinion is the digest of its content, so two forms of one content would
 * give two ids to one claim.
 */
import { hexToBytes, uint8ArrayToHex } from './utils';

// --- The object: Hash.type then Hash.value ---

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
export function fileIdToBytes({ hashTypeId, digest }: FileId): Uint8Array {
    const type = hexToBytes(hashTypeId.trim());
    const value = hexToBytes(digest.trim());
    if (!type || !value || type.length === 0) {
        throw new Error('The id of a file is the hash type and the digest, both in base 16.');
    }
    if (type.length !== value.length) {
        throw new Error(
            `The hash type and the digest of a file must have the same length (${type.length} and ${value.length} bytes).`
        );
    }
    const object = new Uint8Array(type.length + value.length);
    object.set(type, 0);
    object.set(value, type.length);
    return object;
}

/** The hash type and the digest of an object. Null if the object is not Hash.type then Hash.value. */
export function fileIdFromBytes(object: Uint8Array): FileId | null {
    if (object.length === 0 || object.length % 2 !== 0) return null;
    const half = object.length / 2;
    return {
        hashTypeId: uint8ArrayToHex(object.slice(0, half)),
        digest: uint8ArrayToHex(object.slice(half))
    };
}

// --- RFC 8785 ---

/**
 * The bytes of a JSON value in the canonical form of RFC 8785 (section 3.2), as text.
 * The names of an object go in the order of their UTF-16 code units. The strings and the
 * numbers go as `JSON.stringify` writes them: the form that the RFC takes from ECMAScript.
 */
export function canonicalize(value: unknown): string {
    if (value === null || typeof value === 'boolean' || typeof value === 'string') {
        return JSON.stringify(value);
    }
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new Error('A JSON number must be finite.');
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return `[${value.map(canonicalize).join(',')}]`;
    }
    if (typeof value === 'object') {
        const record = value as Record<string, unknown>;
        const members = Object.keys(record)
            .sort()
            .map((name) => `${JSON.stringify(name)}:${canonicalize(record[name])}`);
        return `{${members.join(',')}}`;
    }
    throw new Error(`A ${typeof value} is not a JSON value.`);
}

/** True if a string has a code point from D800 to DFFF that is not a part of a pair (section 8.2 of RFC 8785). */
function hasLoneSurrogate(text: string): boolean {
    return /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(text);
}

// --- RFC 3986 ---

/**
 * True if a text has the syntax of a URI (section 3 of RFC 3986): a scheme, a colon, and then
 * only the characters that a URI can have, where each percent sign starts a pair of base 16 digits.
 */
export function isUri(text: string): boolean {
    return /^[A-Za-z][A-Za-z0-9+.\-]*:[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]*$/.test(text) && !/%(?![0-9A-Fa-f]{2})/.test(text);
}

/**
 * True if a browser can open a link without it running code: the schemes `javascript`, `data` and
 * `vbscript` are not safe. A link can have any scheme, so the interface shows an unsafe one as text.
 */
export function isSafeHref(link: string): boolean {
    return !/^(javascript|data|vbscript):/i.test(link.trim());
}

// --- The content ---

export interface FileSourceContent {
    /** The object, in base 16. */
    file: string;
    link: string;
    manifest: boolean;
}

/** The exact bytes of the content of a file-source. */
export function encodeFileSourceContent(file: Uint8Array, link: string, manifest: boolean): Uint8Array {
    if (!isUri(link)) throw new Error(`The link is not a URI (RFC 3986): ${link}`);
    const content: FileSourceContent = { file: uint8ArrayToHex(file), link, manifest };
    return new TextEncoder().encode(canonicalize(content));
}

/**
 * Reads the content of a file-source. Null if the bytes are not exactly the canonical form of
 * an object with the members `file`, `link` and `manifest`, with the types that the formal gives.
 */
export function decodeFileSourceContent(bytes: Uint8Array): FileSourceContent | null {
    let text: string;
    let value: unknown;
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        value = JSON.parse(text);
    } catch {
        return null;
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
    const content = value as Record<string, unknown>;
    if (Object.keys(content).sort().join(',') !== 'file,link,manifest') return null;
    const { file, link, manifest } = content;
    if (typeof file !== 'string' || !/^([0-9a-f]{2})+$/.test(file)) return null;
    if (typeof link !== 'string' || !isUri(link) || hasLoneSurrogate(link)) return null;
    if (typeof manifest !== 'boolean') return null;
    // A name that appears two times, or any other form (spaces, order, escapes) is not canonical.
    if (canonicalize(content) !== text) return null;
    return { file, link, manifest };
}

// --- The manifest ---

/**
 * The URIs of the text of a manifest, in the order of the lines. A reader removes the bytes 9, 13
 * and 32 at the start and at the end of each line, and does not use a line that has no other byte.
 */
export function manifestLinks(manifest: Uint8Array): string[] {
    const links: string[] = [];
    const isBlank = (b: number) => b === 9 || b === 13 || b === 32;
    let start = 0;
    for (let i = 0; i <= manifest.length; i++) {
        if (i < manifest.length && manifest[i] !== 10) continue;
        let a = start;
        let b = i;
        while (a < b && isBlank(manifest[a])) a++;
        while (b > a && isBlank(manifest[b - 1])) b--;
        if (b > a) links.push(new TextDecoder().decode(manifest.slice(a, b)));
        start = i + 1;
    }
    return links;
}
