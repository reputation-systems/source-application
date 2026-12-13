/**
 * Source Application write surface — a port of `src/lib/ergo/sourceStore.ts` to the
 * headless Node signer path.
 *
 * The browser store calls the reputation library through the Nautilus `ergo`
 * dApp connector; here every write goes through `create_*_with_signer` from
 * `sigma-reputation-system/node` with the env-configured Signer (see lib.mjs). Each
 * write maps to an opinion of the matching type (R4 = digest of its formal):
 *
 *   createProfileBox        → create_proof (PROOF_DESCRIPTION_TYPE_ID)
 *   addFileSource           → opinion(FILE_SOURCE_TYPE_ID, R5=Hash.type‖Hash.value, R8=true,  R9=content)
 *   confirmSource           → addFileSource (a confirming opinion: same content, same opinion id)
 *   updateFileSource        → opinion(FILE_SOURCE_TYPE_ID, ...) — see note below
 *   disputeFileSource       → opinion(FILE_SOURCE_TYPE_ID, R5=Hash.type‖Hash.value, R8=false, R9=content of the source)
 *   publishFileSource       → addFileSource for the digest of a content that the caller has
 *   markUnavailableSource   → opinion(UNAVAILABLE_SOURCE_TYPE_ID, R5=URI as UTF-8, R8=false)
 *   trustProfile            → opinion(SOURCE_PROOF_OPINION_TYPE_ID, R5=id of the proof, R8=isTrusted)
 *
 * The content of a file-source is the canonical JSON of RFC 8785 (members file, link,
 * manifest): `encodeFileSourceContent` gives the exact bytes. It goes in R9 in mode inline.
 *
 * Every opinion spends from the author's PROFILE box, addressed by `mainBoxId`
 * and resolved on-chain via `fetchMainBox`. Results are normalized by
 * `describeResult`: in seed mode a submitted txId; in unsigned mode the unsigned
 * EIP-12 transaction for an external wallet to sign.
 *
 * NOTE on updateFileSource: the original spends the previous FILE_SOURCE box via
 * `update_opinion` (a Nautilus-only flow). The Node entry exposes
 * `create_*_with_signer` but NOT `update_opinion_with_signer`, so here
 * updateFileSource publishes a NEW FILE_SOURCE opinion carrying the new content
 * for the same file. The previous box is left in place (a negative opinion with its
 * content disputes it: see disputeFileSource).
 */
import {
  create_proof_with_signer,
  create_opinion_with_signer
} from 'sigma-reputation-system/node';

import {
  PROOF_DESCRIPTION_TYPE_ID,
  PROOF_TOTAL_SUPPLY,
  FILE_SOURCE_TYPE_ID,
  UNAVAILABLE_SOURCE_TYPE_ID,
  SOURCE_PROOF_OPINION_TYPE_ID,
  HASH_ALGORITHM_IDS,
  fileIdToBytes,
  encodeFileSourceContent,
  computeHash,
  normalizeHashAlgorithmId
} from './core.mjs';

import { EXPLORER_API, makeSigner, fetchMainBox, describeResult } from './lib.mjs';

// The boxes of this application hold their content in R9 (mode inline): it is a few bytes.
const INLINE = { content_mode: 'inline' };

/** The object and the exact content of a file-source, as the text that the library writes in R9. */
function fileSourceParts(fileHash, hashFunctionId, sourceEntry) {
  if (!sourceEntry || typeof sourceEntry.link !== 'string') {
    throw new Error('sourceEntry must be {link, manifest?}: link is a URI (RFC 3986).');
  }
  const object = fileIdToBytes({
    hashTypeId: normalizeHashAlgorithmId(hashFunctionId || HASH_ALGORITHM_IDS.blake2b256),
    digest: fileHash
  });
  const content = new TextDecoder().decode(
    encodeFileSourceContent(object, sourceEntry.link, sourceEntry.manifest === true)
  );
  return { object, content };
}

/** Mint a new reputation PROFILE box (the author identity that holds rep tokens). */
export async function createProfileBox(content = { name: 'Anon' }) {
  const signer = makeSigner();
  const result = await create_proof_with_signer(
    signer,
    EXPLORER_API,
    PROOF_TOTAL_SUPPLY,
    PROOF_DESCRIPTION_TYPE_ID,
    content,
    0n
  );
  return describeResult(result);
}

async function publishFileSourceOpinion(mainBoxId, fileHash, hashFunctionId, sourceEntry, positive) {
  const signer = makeSigner();
  const main_box = await fetchMainBox(mainBoxId);
  const { object, content } = fileSourceParts(fileHash, hashFunctionId, sourceEntry);
  const result = await create_opinion_with_signer(
    signer,
    EXPLORER_API,
    1,
    FILE_SOURCE_TYPE_ID,
    object,
    positive,
    content,
    false,
    main_box,
    INLINE
  );
  return describeResult(result);
}

/** Add a FILE_SOURCE opinion: R5=Hash.type‖Hash.value, R8=positive, R9=canonical content. */
export async function addFileSource(mainBoxId, fileHash, hashFunctionId, sourceEntry) {
  return publishFileSourceOpinion(mainBoxId, fileHash, hashFunctionId, sourceEntry, true);
}

/** Confirm a source — same on-chain shape as addFileSource (a confirming opinion). */
export async function confirmSource(mainBoxId, fileHash, hashFunctionId, sourceEntry) {
  return addFileSource(mainBoxId, fileHash, hashFunctionId, sourceEntry);
}

/**
 * Update a FILE_SOURCE — publishes a fresh FILE_SOURCE opinion with new content
 * for the same file (Node signer surface has no `update_opinion_with_signer`).
 */
export async function updateFileSource(mainBoxId, fileHash, hashFunctionId, sourceEntry) {
  return addFileSource(mainBoxId, fileHash, hashFunctionId, sourceEntry);
}

/**
 * Dispute a FILE_SOURCE: a negative opinion of the same type with the same object and the same
 * content. It says that the place does not give the file.
 */
export async function disputeFileSource(mainBoxId, fileHash, hashFunctionId, sourceEntry) {
  return publishFileSourceOpinion(mainBoxId, fileHash, hashFunctionId, sourceEntry, false);
}

/**
 * Publish a FILE_SOURCE for a content that the caller has: the digest of the bytes (with the hash
 * function, default blake2b-256) and the link where the caller put them. The registry uses this
 * for the content of an opinion in mode id.
 */
export async function publishFileSource(mainBoxId, content, link, { manifest = false, hashFunctionId } = {}) {
  const type = normalizeHashAlgorithmId(hashFunctionId || HASH_ALGORITHM_IDS.blake2b256);
  const digest = computeHash(content, type);
  if (digest === null) throw new Error(`Unsupported hash algorithm: ${type}`);
  return addFileSource(mainBoxId, digest, type, { link, manifest });
}

/** Mark a URL unavailable: opinion against UNAVAILABLE_SOURCE_TYPE_ID, R5=the URI as UTF-8, R8=false. */
export async function markUnavailableSource(mainBoxId, sourceUrl) {
  const signer = makeSigner();
  const main_box = await fetchMainBox(mainBoxId);
  const result = await create_opinion_with_signer(
    signer,
    EXPLORER_API,
    1,
    UNAVAILABLE_SOURCE_TYPE_ID,
    new TextEncoder().encode(sourceUrl),
    false,
    null,
    false,
    main_box,
    INLINE
  );
  return describeResult(result);
}

/** Trust / distrust a profile: opinion against SOURCE_PROOF_OPINION_TYPE_ID, R5=id of the proof, R8=isTrusted. */
export async function trustProfile(mainBoxId, profileTokenId, isTrusted) {
  const signer = makeSigner();
  const main_box = await fetchMainBox(mainBoxId);
  const result = await create_opinion_with_signer(
    signer,
    EXPLORER_API,
    1,
    SOURCE_PROOF_OPINION_TYPE_ID,
    { hex: profileTokenId },
    Boolean(isTrusted),
    null,
    false,
    main_box,
    INLINE
  );
  return describeResult(result);
}
