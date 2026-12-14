import {
    type FileSource,
    type FileSourceDispute,
    type ProfileOpinion,
    type SearchResult,
    type ProfileData,
    type UnavailableSource
} from './sourceObject';
import { hexToBytes, hexToUtf8, uint8ArrayToHex } from './utils';
import {
    FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID,
    SOURCE_PROOF_OPINION_TYPE_ID
} from './envs';
import { type ApiBox } from './object';
import { getTimestampFromBlockId, searchBoxes, parseR6, opinionId } from 'sigma-reputation-system';
import { HASH_ALGORITHMS, normalizeHashAlgorithmId } from './hashUtils';
import {
    decodeFileSourceContent,
    fileIdFromBytes,
    fileIdToBytes,
    type FileSourceContent
} from './fileSourceContent';

/** A box of the type file-source that this application can read. */
interface FileSourceBox {
    box: ApiBox;
    /** R8: a positive opinion is a source, a negative opinion is a dispute of the source with the same content. */
    positive: boolean;
    locked: boolean;
    /** Hash.type of the object, in base 16. */
    hashFunctionId: string;
    /** Hash.value of the object, in base 16. */
    fileHash: string;
    content: FileSourceContent;
    /** The id of the opinion: blake2b-256 of the bytes of the content, in base 16. */
    opinionId: string;
}

/**
 * Reads a box of the type file-source. A reader does not use a box when:
 * - R6 says mode `id`: R9 is then the digest of the content, and this application cannot read the content;
 * - R6 says mode `digest`: R5 is then the digest of the object, and the object is not the id of a file;
 * - the object is not Hash.type then Hash.value;
 * - the content is not exactly the canonical form of the formal, or its member `file` is not the object.
 */
function readFileSourceBox(box: ApiBox): FileSourceBox | null {
    if (!box.assets?.length) return null;
    const r6 = parseR6(box.additionalRegisters.R6?.serializedValue);
    if (r6 === null || r6.content_digest || r6.object_digest) return null;

    const object = hexToBytes(box.additionalRegisters.R5?.renderedValue);
    const file = object && fileIdFromBytes(object);
    const contentBytes = hexToBytes(box.additionalRegisters.R9?.renderedValue);
    if (!object || !file || !contentBytes) return null;

    const content = decodeFileSourceContent(contentBytes);
    if (!content || content.file !== uint8ArrayToHex(object)) return null;

    return {
        box,
        positive: box.additionalRegisters.R8?.renderedValue === 'true',
        locked: r6.locked,
        hashFunctionId: file.hashTypeId,
        fileHash: file.digest,
        content,
        opinionId: uint8ArrayToHex(opinionId(contentBytes))
    };
}

/** The timestamps of the blocks, one request for each block. */
function timestampReader(explorerUri: string) {
    const cache = new Map<string, Promise<number>>();
    return (blockId: string): Promise<number> => {
        if (!cache.has(blockId)) cache.set(blockId, getTimestampFromBlockId(explorerUri, blockId));
        return cache.get(blockId)!;
    };
}

/**
 * Reads all the pages of a search. The search of the library types its boxes with a smaller type
 * than the ApiBox of the Explorer (it has no blockId), so the pages come as `any`.
 */
async function collectBoxes(generator: AsyncGenerator<any[]>): Promise<ApiBox[]> {
    const boxes: ApiBox[] = [];
    for await (const batch of generator) {
        boxes.push(...batch);
    }
    return boxes;
}

async function searchFileSourceBoxes(
    explorerUri: string,
    options: { tokenId?: string; objects?: Uint8Array[]; positive?: boolean; limit?: number }
): Promise<FileSourceBox[]> {
    const found: FileSourceBox[] = [];
    // One search for each object: the explorer matches one R5 at a time. No object is one search of all.
    for (const object of options.objects ?? [undefined]) {
        const generator = searchBoxes(
            explorerUri,
            options.tokenId,
            FILE_SOURCE_TYPE_ID,
            object,
            undefined,
            options.positive,
            undefined,
            undefined,
            options.limit
        );
        for (const box of await collectBoxes(generator)) {
            const read = readFileSourceBox(box);
            // The explorer filters by R8 too: this is a second check of the polarity of what it gives
            if (read && (options.positive === undefined || read.positive === options.positive)) found.push(read);
        }
    }
    return found;
}

function toFileSource(b: FileSourceBox, timestamp: number): FileSource {
    return {
        id: b.box.boxId,
        fileHash: b.fileHash,
        hashFunctionId: b.hashFunctionId,
        opinionId: b.opinionId,
        source: { link: b.content.link, manifest: b.content.manifest },
        ownerTokenId: b.box.assets[0].tokenId,
        reputationAmount: Number(b.box.assets[0].amount),
        timestamp,
        isLocked: b.locked,
        transactionId: b.box.transactionId
    };
}

function toDispute(b: FileSourceBox, timestamp: number): FileSourceDispute {
    return {
        id: b.box.boxId,
        opinionId: b.opinionId,
        fileHash: b.fileHash,
        hashFunctionId: b.hashFunctionId,
        source: { link: b.content.link, manifest: b.content.manifest },
        authorTokenId: b.box.assets[0].tokenId,
        reputationAmount: Number(b.box.assets[0].amount),
        timestamp,
        transactionId: b.box.transactionId
    };
}

/**
 * The objects of the file with a digest: Hash.type then Hash.value. With the id of a hash function,
 * the one object of that function. Without it, the objects of all the hash functions that the
 * application knows, for the ones whose Hash.type has the length of the digest.
 */
function objectsOf(fileHash: string, hashFunctionId?: string): Uint8Array[] {
    if (hashFunctionId) {
        return [fileIdToBytes({ hashTypeId: normalizeHashAlgorithmId(hashFunctionId), digest: fileHash })];
    }
    return HASH_ALGORITHMS
        .filter(({ value }) => value.length === fileHash.trim().length)
        .map(({ value }) => fileIdToBytes({ hashTypeId: value, digest: fileHash }));
}

/**
 * Fetch all the sources (positive opinions of the type file-source) of a file.
 * The file is the digest and the hash function that made it. Without the hash function, the
 * result has the sources of the file with each hash function that the application knows.
 */
export async function fetchFileSourcesByHash(
    fileHash: string,
    explorerUri: string,
    hashFunctionId?: string
): Promise<FileSource[]> {
    const boxes = await searchFileSourceBoxes(explorerUri, {
        objects: objectsOf(fileHash, hashFunctionId),
        positive: true
    });
    const timestamp = timestampReader(explorerUri);
    const sources: FileSource[] = [];
    for (const b of boxes) sources.push(toFileSource(b, await timestamp(b.box.blockId)));
    sources.sort((a, b) => b.timestamp - a.timestamp);
    return sources;
}

/**
 * Fetch all the negative opinions of the type file-source of a file. A negative opinion with the
 * same content as a source (the same opinion id) says that the place does not give the file.
 */
export async function fetchFileSourceDisputes(
    fileHash: string,
    explorerUri: string,
    hashFunctionId?: string
): Promise<FileSourceDispute[]> {
    const boxes = await searchFileSourceBoxes(explorerUri, {
        objects: objectsOf(fileHash, hashFunctionId),
        positive: false
    });
    const timestamp = timestampReader(explorerUri);
    const disputes: FileSourceDispute[] = [];
    for (const b of boxes) disputes.push(toDispute(b, await timestamp(b.box.blockId)));
    return disputes;
}

/**
 * Fetch all UNAVAILABLE_SOURCE boxes for a specific URL.
 * The object is the URI as UTF-8 bytes, and the opinion is always negative.
 */
export async function fetchUnavailableSources(sourceUrl: string, explorerUri: string): Promise<UnavailableSource[]> {
    if (!sourceUrl) return [];
    const generator = searchBoxes(
        explorerUri, undefined, UNAVAILABLE_SOURCE_TYPE_ID, new TextEncoder().encode(sourceUrl),
        undefined, false
    );
    const boxes = await collectBoxes(generator);
    const timestamp = timestampReader(explorerUri);

    const unavailabilities: UnavailableSource[] = [];
    for (const box of boxes) {
        if (!box.assets?.length) continue;
        unavailabilities.push({
            id: box.boxId,
            sourceUrl: sourceUrl,
            authorTokenId: box.assets[0].tokenId,
            reputationAmount: Number(box.assets[0].amount),
            timestamp: await timestamp(box.blockId),
            transactionId: box.transactionId
        });
    }

    return unavailabilities;
}

const PROOF_ID = /^[0-9a-fA-F]{64}$/;

/**
 * Fetch all PROFILE_OPINION boxes targeting a specific profile.
 * The type is `source-proof-opinion`: its object is the id of the other proof.
 * Returns all trust/distrust opinions for this profile.
 */
export async function fetchProfileOpinions(profileTokenId: string, explorerUri: string): Promise<ProfileOpinion[]> {
    if (!PROOF_ID.test(profileTokenId)) return [];
    const generator = searchBoxes(
        explorerUri, undefined, SOURCE_PROOF_OPINION_TYPE_ID, { hex: profileTokenId }
    );
    const boxes = await collectBoxes(generator);
    const timestamp = timestampReader(explorerUri);

    const opinions: ProfileOpinion[] = [];

    for (const box of boxes) {
        if (!box.assets?.length) continue;

        opinions.push({
            id: box.boxId,
            targetProfileTokenId: profileTokenId.toLowerCase(),
            isTrusted: box.additionalRegisters.R8?.renderedValue === 'true',
            authorTokenId: box.assets[0].tokenId,
            reputationAmount: Number(box.assets[0].amount),
            timestamp: await timestamp(box.blockId),
            transactionId: box.transactionId
        });
    }

    return opinions;
}

/**
 * Fetch all the sources (positive opinions of the type file-source) of a specific profile.
 */
export async function fetchFileSourcesByProfile(profileTokenId: string, limit: number = 50, explorerUri: string): Promise<FileSource[]> {
    const boxes = await searchFileSourceBoxes(explorerUri, { tokenId: profileTokenId, positive: true, limit });
    const timestamp = timestampReader(explorerUri);
    const sources: FileSource[] = [];
    for (const b of boxes) sources.push(toFileSource(b, await timestamp(b.box.blockId)));
    sources.sort((a, b) => b.timestamp - a.timestamp);
    return sources;
}

/**
 * Fetch all the negative opinions of the type file-source of a specific profile.
 */
export async function fetchFileSourceDisputesByProfile(profileTokenId: string, limit: number = 50, explorerUri: string): Promise<FileSourceDispute[]> {
    const boxes = await searchFileSourceBoxes(explorerUri, { tokenId: profileTokenId, positive: false, limit });
    const timestamp = timestampReader(explorerUri);
    const disputes: FileSourceDispute[] = [];
    for (const b of boxes) disputes.push(toDispute(b, await timestamp(b.box.blockId)));
    return disputes;
}

/**
 * Fetch all UNAVAILABLE_SOURCE boxes created by a specific profile.
 */
export async function fetchUnavailableSourcesByProfile(profileTokenId: string, limit: number = 50, explorerUri: string): Promise<UnavailableSource[]> {
    const generator = searchBoxes(
        explorerUri, profileTokenId, UNAVAILABLE_SOURCE_TYPE_ID, undefined,
        undefined, false, undefined, undefined, limit
    );
    const boxes = await collectBoxes(generator);
    const timestamp = timestampReader(explorerUri);

    const unavailabilities: UnavailableSource[] = [];
    for (const box of boxes) {
        if (!box.assets?.length) continue;
        unavailabilities.push({
            id: box.boxId,
            sourceUrl: hexToUtf8(box.additionalRegisters.R5?.renderedValue || "") || "",
            authorTokenId: box.assets[0].tokenId,
            reputationAmount: Number(box.assets[0].amount),
            timestamp: await timestamp(box.blockId),
            transactionId: box.transactionId
        });
    }
    return unavailabilities;
}

/**
 * Fetch all PROFILE_OPINION boxes created by a specific profile.
 */
export async function fetchProfileOpinionsByAuthor(authorTokenId: string, explorerUri: string): Promise<ProfileOpinion[]> {
    const generator = searchBoxes(explorerUri, authorTokenId, SOURCE_PROOF_OPINION_TYPE_ID);
    const boxes = await collectBoxes(generator);
    const timestamp = timestampReader(explorerUri);

    const opinions: ProfileOpinion[] = [];
    for (const box of boxes) {
        if (!box.assets?.length) continue;
        const target = box.additionalRegisters.R5?.renderedValue || "";
        // The object of this type is the id of a proof: 32 bytes.
        if (!PROOF_ID.test(target)) continue;
        opinions.push({
            id: box.boxId,
            targetProfileTokenId: target.toLowerCase(),
            isTrusted: box.additionalRegisters.R8?.renderedValue === 'true',
            authorTokenId: box.assets[0].tokenId,
            reputationAmount: Number(box.assets[0].amount),
            timestamp: await timestamp(box.blockId),
            transactionId: box.transactionId
        });
    }
    return opinions;
}

/**
 * Load file sources by hash.
 * The invalidations of a source are the negative opinions of the type file-source that have its opinion id.
 */
export async function searchByHash(
    fileHash: string,
    explorerUri: string,
    hashFunctionId?: string
): Promise<SearchResult> {
    const sources = await fetchFileSourcesByHash(fileHash, explorerUri, hashFunctionId);
    const disputes = await fetchFileSourceDisputes(fileHash, explorerUri, hashFunctionId);
    const invalidations: { [sourceId: string]: FileSourceDispute[] } = {};
    const unavailabilities: { [sourceUrl: string]: UnavailableSource[] } = {};

    for (const source of sources) {
        const invs = disputes.filter((d) => d.opinionId === source.opinionId);
        if (invs.length > 0) invalidations[source.id] = invs;

        // Fetch unavailabilities for the source URL
        const url = source.source?.link;
        if (url && !unavailabilities[url]) {
            const unavs = await fetchUnavailableSources(url, explorerUri);
            if (unavs.length > 0) unavailabilities[url] = unavs;
        }
    }

    return { sources, invalidations, unavailabilities };
}

/**
 * Load all data related to a profile.
 */
export async function loadProfileData(profileTokenId: string, explorerUri: string): Promise<ProfileData> {
    const sources = await fetchFileSourcesByProfile(profileTokenId, 50, explorerUri);
    const invalidations = await fetchFileSourceDisputesByProfile(profileTokenId, 50, explorerUri);
    const unavailabilities = await fetchUnavailableSourcesByProfile(profileTokenId, 50, explorerUri);
    const opinions = await fetchProfileOpinions(profileTokenId, explorerUri);
    const opinionsGiven = await fetchProfileOpinionsByAuthor(profileTokenId, explorerUri);

    return {
        sources,
        invalidations,
        unavailabilities,
        opinions,
        opinionsGiven
    };
}
