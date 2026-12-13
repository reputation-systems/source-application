/**
 * Bundle ENTRY for the Source Application MCP read surface.
 *
 * This file re-exports the library's OWN TypeScript logic straight from
 * `src/lib/ergo/*`. `mcp/build.mjs` runs esbuild over this entry to emit a single
 * Node-loadable ESM module (`mcp/_generated/lib.bundle.mjs`) with the browser-only
 * bits aliased away (`$app/environment`, `dompurify`) and `sigma-reputation-system`
 * redirected to its Node entry (`sigma-reputation-system/node`, kept external).
 *
 * The point: the read business logic lives ONCE, in `src/`. Nothing here is a
 * re-implementation — every symbol below is the real `src` function/constant.
 */

// Reads (Explorer box queries + content parsing) — src/lib/ergo/sourceFetch.ts
export {
  fetchFileSourcesByHash,
  fetchFileSourceDisputes,
  fetchUnavailableSources,
  fetchProfileOpinions,
  fetchFileSourcesByProfile,
  fetchFileSourceDisputesByProfile,
  fetchUnavailableSourcesByProfile,
  fetchProfileOpinionsByAuthor,
  searchByHash,
  loadProfileData
} from '../src/lib/ergo/sourceFetch.ts';

// The object and the content of a file-source (RFC 8785) — src/lib/ergo/fileSourceContent.ts
export {
  fileIdToBytes,
  fileIdFromBytes,
  encodeFileSourceContent,
  decodeFileSourceContent,
  manifestLinks,
  isUri
} from '../src/lib/ergo/fileSourceContent.ts';

// Pure helpers + types — src/lib/ergo/sourceObject.ts
export {
  getPrimaryUrl,
  getAllUrls,
  groupByDownloadSource,
  groupByProfile,
  calculateProfileTrust,
  aggregateSourceScore
} from '../src/lib/ergo/sourceObject.ts';

// Type ids (digests of the formals) + supply — src/lib/ergo/envs.ts
export {
  PROOF_DESCRIPTION_TYPE_ID,
  PROOF_TOTAL_SUPPLY,
  FILE_SOURCE_TYPE_ID,
  UNAVAILABLE_SOURCE_TYPE_ID,
  SOURCE_PROOF_OPINION_TYPE_ID
} from '../src/lib/ergo/envs.ts';

// The opinion types of the source application (descriptors in src/lib/descriptors) — src/lib/ergo/types.ts
export { SOURCE_TYPES, sourceTypes } from '../src/lib/ergo/types.ts';

// Hash helpers — src/lib/ergo/hashUtils.ts
export {
  HASH_ALGORITHM_IDS,
  HASH_ALGORITHMS,
  HASH_OPTIONS,
  SEARCH_HASH_ALGORITHMS,
  computeHash,
  validateHash,
  normalizeHashAlgorithmId,
  getAlgorithmLabel
} from '../src/lib/ergo/hashUtils.ts';

// Byte/hex helper — src/lib/ergo/utils.ts
export { hexToUtf8 } from '../src/lib/ergo/utils.ts';
