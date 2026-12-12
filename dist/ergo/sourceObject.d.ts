/**
 * Data models for Source Application
 *
 * This module defines the core interfaces for the decentralized File Discovery
 * and Verification system built on Ergo blockchain.
 */
export interface SourceEntry {
    link: string;
    manifest: boolean;
}
export interface FileSource {
    id: string;
    fileHash: string;
    hashFunctionId: string;
    opinionId: string;
    source: SourceEntry;
    ownerTokenId: string;
    reputationAmount: number;
    timestamp: number;
    isLocked: boolean;
    transactionId: string;
}
export interface FileSourceDispute {
    id: string;
    opinionId: string;
    fileHash: string;
    hashFunctionId: string;
    source: SourceEntry;
    authorTokenId: string;
    reputationAmount: number;
    timestamp: number;
    transactionId: string;
}
export interface UnavailableSource {
    id: string;
    sourceUrl: string;
    authorTokenId: string;
    reputationAmount: number;
    timestamp: number;
    transactionId: string;
}
export interface ProfileOpinion {
    id: string;
    targetProfileTokenId: string;
    isTrusted: boolean;
    authorTokenId: string;
    reputationAmount: number;
    timestamp: number;
    transactionId: string;
}
export interface TimelineEvent {
    timestamp: number;
    type: 'FILE_SOURCE' | 'FILE_SOURCE_DISPUTE' | 'UNAVAILABLE_SOURCE' | 'PROFILE_OPINION';
    label: string;
    color: string;
    authorTokenId?: string;
    data: any;
}
export interface SearchResult {
    sources: FileSource[];
    invalidations: {
        [sourceId: string]: FileSourceDispute[];
    };
    unavailabilities: {
        [sourceUrl: string]: UnavailableSource[];
    };
}
export interface ProfileData {
    sources: FileSource[];
    invalidations: FileSourceDispute[];
    unavailabilities: UnavailableSource[];
    opinions: ProfileOpinion[];
    opinionsGiven: ProfileOpinion[];
}
export interface CachedData<T> {
    [key: string]: {
        data: T;
        timestamp: number;
    };
}
/**
 * File source with aggregated opinion data
 */
export interface FileSourceWithScore extends FileSource {
    confirmations: FileSource[];
    invalidations: FileSourceDispute[];
    unavailabilities: UnavailableSource[];
    confirmationScore: number;
    invalidationScore: number;
    unavailabilityScore: number;
    ownerTrustScore: number;
}
/**
 * Data for a unique download source (URL)
 */
export interface DownloadSourceGroup {
    sourceUrl: string;
    sources: FileSource[];
    owners: string[];
    invalidations: FileSourceDispute[];
    unavailabilities: UnavailableSource[];
}
/**
 * Data for a specific profile's contributions to a hash
 */
export interface ProfileSourceGroup {
    profileTokenId: string;
    sources: FileSource[];
}
/**
 * Get the primary URL from a FileSource.
 * Returns the first source entry's URL, or an empty string if no sources.
 */
export declare function getPrimaryUrl(source: FileSource): string;
/**
 * Get all URLs from a FileSource.
 * With single source entry, returns an array with one URL.
 */
export declare function getAllUrls(source: FileSource): string[];
/**
 * Group file sources by their download URLs.
 * A FileSource can contain multiple URLs; it will appear in each group.
 */
export declare function groupByDownloadSource(sources: FileSource[], invalidationsMap: Record<string, {
    data: FileSourceDispute[];
}>, unavailabilitiesMap: Record<string, {
    data: UnavailableSource[];
}>): DownloadSourceGroup[];
/**
 * Group file sources by the profile that submitted them.
 */
export declare function groupByProfile(sources: FileSource[]): ProfileSourceGroup[];
/**
 * Calculate the trust score for a profile based on PROFILE_OPINION boxes.
 */
export declare function calculateProfileTrust(profileTokenId: string, opinions: ProfileOpinion[]): number;
/**
 * Aggregate opinions into score data for a file source.
 */
export declare function aggregateSourceScore(source: FileSource, allSources: FileSource[], invalidations: FileSourceDispute[], unavailabilities: UnavailableSource[], profileOpinions?: ProfileOpinion[]): FileSourceWithScore;
