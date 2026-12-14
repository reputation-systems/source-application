import { create_proof, create_opinion, update_opinion, opinionId } from 'sigma-reputation-system';
import { type RPBox, type ReputationProof } from 'sigma-reputation-system';
import { type FileSource, type SourceEntry } from './sourceObject';
import {
    FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID,
    SOURCE_PROOF_OPINION_TYPE_ID,
    PROOF_TOTAL_SUPPLY,
    PROOF_DESCRIPTION_TYPE_ID,
} from './envs';
import { HASH_ALGORITHM_IDS, computeHash, normalizeHashAlgorithmId } from './hashUtils';
import { encodeFileSourceContent, fileIdToBytes } from './fileSourceContent';
import { hexToBytes, uint8ArrayToHex } from './utils';

/** The signer of the transaction. Default: the wallet of the browser (Nautilus). */
type Signer = Parameters<typeof create_opinion>[8];

/** The boxes of this application hold their content in R9 (mode inline): it is a few bytes. */
const INLINE = { content_mode: 'inline' } as const;

/**
 * Gets the main profile box from a ReputationProof.
 * Returns the reserve box: the box whose object is the id of the proof token.
 */
function getMainProfileBox(proof: ReputationProof | null): RPBox | null {
    if (!proof) return null;
    return proof.current_boxes.find((b: RPBox) => b.object_pointer === proof.token_id && b.object_mode !== "digest") || null;
}

/** The content of a file-source as the text that the library writes in R9 (the canonical JSON is ASCII). */
function fileSourceContentText(file: Uint8Array, entry: SourceEntry): string {
    return new TextDecoder().decode(encodeFileSourceContent(file, entry.link, entry.manifest));
}

// --- PROFILE MANAGEMENT ---

/**
 * Creates a user profile box (same as forum): the reserve box of a new reputation proof,
 * with the type `proof-description`.
 */
export async function createProfileBox(explorerUri: string): Promise<string> {
    const profileTxId = await create_proof(
        explorerUri,
        PROOF_TOTAL_SUPPLY,
        PROOF_DESCRIPTION_TYPE_ID,
        { name: "Anon" }
    );

    if (!profileTxId) {
        throw new Error("Fatal error: The profile creation transaction failed to send.");
    }

    console.warn(
        "User profile not found. A new one has been created. Please wait ~2 minutes for the transaction to confirm and try again."
    );

    return profileTxId;
}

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
export async function addFileSource(
    fileHash: string,
    hashFunctionId: string,
    sourceEntry: SourceEntry,
    proof: ReputationProof | null,
    explorerUri: string,
    signer?: Signer
): Promise<string> {
    console.log("API: addFileSource", { fileHash, hashFunctionId, sourceEntry });

    if (!proof) {
        throw new Error("Reputation proof is required to add a file source.");
    }

    const mainBox = getMainProfileBox(proof);

    if (!mainBox) {
        throw new Error("Profile box required but not available yet. Please wait for profile creation to confirm.");
    }

    const object = fileIdToBytes({
        hashTypeId: normalizeHashAlgorithmId(hashFunctionId || HASH_ALGORITHM_IDS.blake2b256),
        digest: fileHash
    });

    const tx = await create_opinion(
        explorerUri,                // explorerUri: Explorer API endpoint
        1,                          // token_amount: 1 token for the new file source box
        FILE_SOURCE_TYPE_ID,        // type_id: digest of the formal of file-source
        object,                     // object_pointer: R5 - Hash.type then Hash.value of the file
        true,                       // polarization: R8 - Positive opinion
        fileSourceContentText(object, sourceEntry), // content: R9 - canonical JSON
        false,                      // is_locked: R6 - Unlocked
        mainBox,                    // main_box: The profile box to split from
        signer,
        INLINE
    );

    if (!tx) throw new Error("File source transaction failed.");
    console.log("File source transaction sent, ID:", tx);

    return tx;
}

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
export async function publishFileSource(
    content: Uint8Array,
    link: string,
    proof: ReputationProof | null,
    explorerUri: string,
    options: { manifest?: boolean; hashFunctionId?: string; signer?: Signer } = {}
): Promise<string> {
    const hashFunctionId = normalizeHashAlgorithmId(options.hashFunctionId ?? HASH_ALGORITHM_IDS.blake2b256);
    const digest = computeHash(content, hashFunctionId);
    if (digest === null) {
        throw new Error(`Cannot make the id of the file: unsupported hash function "${hashFunctionId}".`);
    }
    return addFileSource(
        digest,
        hashFunctionId,
        { link, manifest: options.manifest ?? false },
        proof,
        explorerUri,
        options.signer
    );
}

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
export async function updateFileSource(
    oldBoxId: string,
    newSourceEntry: SourceEntry,
    proof: ReputationProof | null,
    explorerUri: string
): Promise<string> {
    console.log("API: updateFileSource", { oldBoxId, newSourceEntry });

    // Find the existing file source box to update
    const existingBox = proof?.current_boxes.find((b: RPBox) => b.box.boxId === oldBoxId) || null;
    if (!existingBox) {
        throw new Error("File source box to update not found.");
    }
    // The object of the box is the id of the file, and the content holds it
    const object = hexToBytes(existingBox.object_pointer);
    if (!object) {
        throw new Error("The object of the file source box is not an id of a file.");
    }

    const tx = await update_opinion(
        explorerUri,
        existingBox,
        true,
        fileSourceContentText(object, newSourceEntry),
        0,
        0n,
        undefined,
        undefined,
        INLINE
    );

    if (!tx) throw new Error("File source update transaction failed.");
    console.log("File source update transaction sent, ID:", tx);

    return tx;
}

/**
 * Confirm a FILE_SOURCE box.
 * Creates a new FILE_SOURCE box with the same file and content: it has the same opinion id, so
 * a reader adds its weight to the weight of the source.
 */
export async function confirmSource(
    fileHash: string,
    hashFunctionId: string,
    sourceEntry: SourceEntry,
    proof: ReputationProof | null,
    currentSources: FileSource[],
    explorerUri: string
): Promise<string> {
    console.log("API: confirmSource", { fileHash, sourceEntry });

    // Safety check: has the user already confirmed this?
    const userTokenId = proof?.token_id;

    if (userTokenId && currentSources.some(s =>
        s.source?.link === sourceEntry.link &&
        s.source?.manifest === sourceEntry.manifest &&
        s.ownerTokenId === userTokenId
    )) {
        throw new Error("You have already confirmed this source.");
    }

    return await addFileSource(fileHash, hashFunctionId, sourceEntry, proof, explorerUri);
}

/**
 * Dispute a FILE_SOURCE: a negative opinion of the type file-source with the same object and the
 * same content. It says that the place does not give the file. It has the opinion id of the source.
 */
export async function disputeFileSource(source: FileSource, proof: ReputationProof | null, explorerUri: string): Promise<string> {
    console.log("API: disputeFileSource", { sourceBoxId: source.id });

    const mainBox = getMainProfileBox(proof);
    if (!mainBox) {
        throw new Error("Profile box required but not available yet.");
    }

    const object = fileIdToBytes({ hashTypeId: source.hashFunctionId, digest: source.fileHash });
    const content = encodeFileSourceContent(object, source.source.link, source.source.manifest);
    if (uint8ArrayToHex(opinionId(content)) !== source.opinionId) {
        throw new Error("The content of the dispute is not the content of the source.");
    }

    const tx = await create_opinion(
        explorerUri,
        1,
        FILE_SOURCE_TYPE_ID,
        object,
        false,
        new TextDecoder().decode(content),
        false,
        mainBox,
        undefined,
        INLINE
    );

    if (!tx) throw new Error("Dispute transaction failed.");
    console.log("Dispute transaction sent, ID:", tx);

    return tx;
}

/**
 * Mark a source URL as unavailable.
 * Creates an UNAVAILABLE_SOURCE box with R5=the URI as UTF-8 bytes, a negative opinion, and no content.
 */
export async function markUnavailableSource(sourceUrl: string, proof: ReputationProof | null, explorerUri: string): Promise<string> {
    console.log("API: markUnavailableSource", sourceUrl);

    const mainBox = getMainProfileBox(proof);
    if (!mainBox) {
        throw new Error("Profile box required but not available yet.");
    }

    const tx = await create_opinion(
        explorerUri,
        1,
        UNAVAILABLE_SOURCE_TYPE_ID,
        new TextEncoder().encode(sourceUrl),
        false,
        null,
        false,
        mainBox,
        undefined,
        INLINE
    );

    if (!tx) throw new Error("Unavailable source transaction failed.");
    console.log("Unavailable source transaction sent, ID:", tx);

    return tx;
}

/**
 * Trust or distrust a profile.
 * Creates a `source-proof-opinion` box with R5=the id of the proof (32 bytes), R8=isTrusted.
 */
export async function trustProfile(profileTokenId: string, isTrusted: boolean, proof: ReputationProof | null, explorerUri: string): Promise<string> {
    console.log("API: trustProfile", { profileTokenId, isTrusted });

    const opinionBox = getMainProfileBox(proof);
    if (!opinionBox) {
        throw new Error("Profile box required but not available yet.");
    }

    const tx = await create_opinion(
        explorerUri,
        1,
        SOURCE_PROOF_OPINION_TYPE_ID,
        { hex: profileTokenId },
        isTrusted,
        null,
        false,
        opinionBox,
        undefined,
        INLINE
    );

    if (!tx) throw new Error("Profile opinion transaction failed.");
    console.log("Profile opinion transaction sent, ID:", tx);

    return tx;
}
