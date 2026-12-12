/**
 * Source Application registry — THIN Node adapter over the library's own logic.
 *
 * There is NO re-implementation here. The read layer (Explorer box queries, R9
 * parsing, the `fetch*` reads, the pure aggregation helpers, the hash helpers and
 * the type ids) lives ONCE in `src/lib/ergo/*` and is compiled to a single
 * Node-loadable ESM module — `_generated/lib.bundle.mjs` — by `mcp/build.mjs`
 * (run `npm run build:mcp`). This file only:
 *
 *   1. re-exports the pure helpers + constants verbatim from that bundle, and
 *   2. wraps the chain reads to default `explorerUri` to SOURCE_EXPLORER_API,
 *      since the library functions take `explorerUri` as a required argument.
 *
 * Reuse instead of duplication is the whole point: change a read in `src/` and a
 * rebuild flows it through here, the stdio server and the HTTP `.service` alike.
 */
import * as lib from './_generated/lib.bundle.mjs';

export const DEFAULT_EXPLORER_API =
  (typeof process !== 'undefined' && process.env && process.env.SOURCE_EXPLORER_API) ||
  'https://api.ergoplatform.com';

// ── Type ids (digests of the formals) + supply (from src/lib/ergo/envs.ts) ──
export const PROOF_DESCRIPTION_TYPE_ID = lib.PROOF_DESCRIPTION_TYPE_ID;
export const PROOF_TOTAL_SUPPLY = lib.PROOF_TOTAL_SUPPLY;
export const FILE_SOURCE_TYPE_ID = lib.FILE_SOURCE_TYPE_ID;
export const UNAVAILABLE_SOURCE_TYPE_ID = lib.UNAVAILABLE_SOURCE_TYPE_ID;
export const SOURCE_PROOF_OPINION_TYPE_ID = lib.SOURCE_PROOF_OPINION_TYPE_ID;
// The types that the application knows: the ones of the library and its own (src/lib/ergo/types.ts).
export const sourceTypes = lib.sourceTypes;

// ── Object and content of a file-source (src/lib/ergo/fileSourceContent.ts) + byte helper ─
export const fileIdToBytes = lib.fileIdToBytes;
export const fileIdFromBytes = lib.fileIdFromBytes;
export const encodeFileSourceContent = lib.encodeFileSourceContent;
export const decodeFileSourceContent = lib.decodeFileSourceContent;
export const manifestLinks = lib.manifestLinks;
export const isUri = lib.isUri;
export const hexToUtf8 = lib.hexToUtf8;

// ── Pure aggregation helpers (verbatim, src/lib/ergo/sourceObject.ts) ────────
export const getPrimaryUrl = lib.getPrimaryUrl;
export const getAllUrls = lib.getAllUrls;
export const groupByDownloadSource = lib.groupByDownloadSource;
export const groupByProfile = lib.groupByProfile;
export const calculateProfileTrust = lib.calculateProfileTrust;
export const aggregateSourceScore = lib.aggregateSourceScore;

// ── Hash helpers (verbatim, src/lib/ergo/hashUtils.ts) ───────────────────────
export const HASH_ALGORITHM_IDS = lib.HASH_ALGORITHM_IDS;
export const HASH_ALGORITHMS = lib.HASH_ALGORITHMS;
export const HASH_OPTIONS = lib.HASH_OPTIONS;
export const SEARCH_HASH_ALGORITHMS = lib.SEARCH_HASH_ALGORITHMS;
export const computeHash = lib.computeHash;
export const validateHash = lib.validateHash;
export const normalizeHashAlgorithmId = lib.normalizeHashAlgorithmId;
export const getAlgorithmLabel = lib.getAlgorithmLabel;

// ── Reads (src/lib/ergo/sourceFetch.ts) — explorerUri defaulted ──────────────
// The library functions require `explorerUri`; these thin wrappers inject the
// configured default while preserving the exact positional signatures.
// The id of a file is Hash.type then Hash.value: `hashFunctionId` is the Hash.type. Without it, the
// reads look for each hash function that the library knows.
export const fetchFileSourcesByHash = (fileHash, hashFunctionId = undefined, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchFileSourcesByHash(fileHash, explorerUri, hashFunctionId);

export const fetchFileSourceDisputes = (fileHash, hashFunctionId = undefined, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchFileSourceDisputes(fileHash, explorerUri, hashFunctionId);

export const fetchUnavailableSources = (sourceUrl, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchUnavailableSources(sourceUrl, explorerUri);

export const fetchProfileOpinions = (profileTokenId, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchProfileOpinions(profileTokenId, explorerUri);

export const fetchFileSourcesByProfile = (profileTokenId, limit = 50, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchFileSourcesByProfile(profileTokenId, limit, explorerUri);

export const fetchFileSourceDisputesByProfile = (profileTokenId, limit = 50, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchFileSourceDisputesByProfile(profileTokenId, limit, explorerUri);

export const fetchUnavailableSourcesByProfile = (profileTokenId, limit = 50, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchUnavailableSourcesByProfile(profileTokenId, limit, explorerUri);

export const fetchProfileOpinionsByAuthor = (authorTokenId, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.fetchProfileOpinionsByAuthor(authorTokenId, explorerUri);

export const searchByHash = (fileHash, hashFunctionId = undefined, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.searchByHash(fileHash, explorerUri, hashFunctionId);

export const loadProfileData = (profileTokenId, explorerUri = DEFAULT_EXPLORER_API) =>
  lib.loadProfileData(profileTokenId, explorerUri);
