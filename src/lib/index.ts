// Source Application Library - Main Entry Point
// This library provides functions and components for decentralized file discovery and verification

// ===== SOURCE FETCH FUNCTIONS =====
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
} from './ergo/sourceFetch';

// ===== SOURCE STORE FUNCTIONS =====
export {
    createProfileBox,
    addFileSource,
    publishFileSource,
    updateFileSource,
    confirmSource,
    disputeFileSource,
    markUnavailableSource,
    trustProfile
} from './ergo/sourceStore';

// ===== SOURCE OBJECT TYPES & HELPERS =====
export type {
    SourceEntry,
    FileSource,
    FileSourceDispute,
    UnavailableSource,
    ProfileOpinion,
    TimelineEvent,
    FileSourceWithScore,
    DownloadSourceGroup,
    ProfileSourceGroup,
    SearchResult,
    ProfileData
} from './ergo/sourceObject';

export {
    groupByDownloadSource,
    groupByProfile,
    calculateProfileTrust,
    aggregateSourceScore,
    getPrimaryUrl,
    getAllUrls
} from './ergo/sourceObject';

// ===== FILE-SOURCE OBJECT AND CONTENT (RFC 8785) =====
export type { FileId, FileSourceContent } from './ergo/fileSourceContent';
export {
    fileIdToBytes,
    fileIdFromBytes,
    encodeFileSourceContent,
    decodeFileSourceContent,
    manifestLinks,
    canonicalize,
    isUri
} from './ergo/fileSourceContent';

// ===== COMMON TYPES =====
export type {
    ReputationProof,
    RPBox,
    OpinionType,
    ApiBox
} from './ergo/object';

// ===== ENVIRONMENT CONSTANTS =====
export {
    PROOF_DESCRIPTION_TYPE_ID,
    PROOF_TOTAL_SUPPLY,
    FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID,
    SOURCE_PROOF_OPINION_TYPE_ID,
} from './ergo/envs';

// ===== OPINION TYPES (descriptors) =====
export { SOURCE_TYPES, sourceTypes } from './ergo/types';

// ===== CONTENT BY DIGEST =====
export { createFileSourceContentStore } from './ergo/contentStore';
export type { ContentStore, FileSourceContentStoreOptions } from './ergo/contentStore';

// ===== SETTINGS STORES =====
export {
    hashValidationEnabled
} from './ergo/store';

// ===== HASH UTILITIES =====
export {
    HASH_ALGORITHM_IDS,
    computeHash,
    HASH_OPTIONS,
    SEARCH_HASH_ALGORITHMS,
    normalizeHashAlgorithmId
} from './ergo/hashUtils';

// ===== SVELTE COMPONENTS =====
export { default as ProfileCard } from './components/ProfileCard.svelte';
export { default as FileSourceCreation } from './components/FileSourceCreation.svelte';
export { default as FileSourceCard } from './components/FileSourceCard.svelte';
export { default as FileCard } from './components/FileCard.svelte';
export { default as SearchByHash } from './components/SearchByHash.svelte';
export { default as ProfileSources } from './components/ProfileSources.svelte';
export { default as DownloadSourceCard } from './components/DownloadSourceCard.svelte';
export { default as ProfileSourceGroupView } from './components/ProfileSourceGroup.svelte';
export { default as Timeline } from './components/Timeline.svelte';
export { default as SettingsModal } from './components/SettingsModal.svelte';
export { default as ProfileModal } from './components/ProfileModal.svelte';
export { default as AddSource } from './components/AddSource.svelte';
