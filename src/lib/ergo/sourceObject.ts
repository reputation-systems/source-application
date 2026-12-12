/**
 * Data models for Source Application
 * 
 * This module defines the core interfaces for the decentralized File Discovery 
 * and Verification system built on Ergo blockchain.
 */


// --- SOURCE ENTRY (the place of a FILE_SOURCE opinion) ---
// The content of an opinion of the type `file-source` has the members `file`, `link` and `manifest`
// (see ./fileSourceContent.ts). The member `file` is the object, so a SourceEntry has the other two.
export interface SourceEntry {
    link: string;       // A URI (RFC 3986)
    manifest: boolean;  // false: the link gives the bytes of the file. true: the link gives a text with one URI on each line.
}

// --- FILE_SOURCE (opinion type `file-source`, positive) ---
// A place where people can get a file. The object is Hash.type then Hash.value of the file.
export interface FileSource {
    id: string;              // Box ID of the source
    fileHash: string;        // Hash.value of the object, in base 16 (the anchor - users search by this)
    hashFunctionId: string;  // Hash.type of the object, in base 16 (HASH(EMPTY_INPUT))
    opinionId: string;       // The id of the opinion (the concept opinion-id): blake2b-256 of the content, in base 16
    source: SourceEntry;     // The link and the manifest flag, from the content (R9)
    ownerTokenId: string;    // Reputation Token ID from assets[0]
    reputationAmount: number; // Amount of reputation tokens in this box
    timestamp: number;       // Block timestamp
    isLocked: boolean;       // R6: the lock is not a part of the type
    transactionId: string;   // Transaction ID
}

// --- FILE_SOURCE dispute (opinion type `file-source`, negative) ---
// A negative opinion with the same content as a source says that the place does not give the file.
// It is the same type as the source, so it has the same object and the same opinion id.
export interface FileSourceDispute {
    id: string;              // Box ID of this opinion
    opinionId: string;       // The id of the opinion: the same as the source that it disputes
    fileHash: string;        // Hash.value of the object, in base 16
    hashFunctionId: string;  // Hash.type of the object, in base 16
    source: SourceEntry;     // The place that does not give the file
    authorTokenId: string;   // Reputation Token ID from assets[0]
    reputationAmount: number; // Token amount (weight)
    timestamp: number;       // Block timestamp
    transactionId: string;   // Transaction ID
}

// --- UNAVAILABLE_SOURCE (Box Type 5) ---
// Represents an opinion that a specific URL is no longer available.
export interface UnavailableSource {
    id: string;              // Box ID of this opinion
    sourceUrl: string;       // R5: The URL being marked as unavailable
    authorTokenId: string;   // Reputation Token ID from assets[0]
    reputationAmount: number; // Token amount (weight)
    timestamp: number;       // Block timestamp
    transactionId: string;   // Transaction ID
}

// --- PROFILE_OPINION (Box Type 3) ---
// Represents trusting a User/Profile rather than a specific box.
// Provides persistent trust mechanism when sources update.
export interface ProfileOpinion {
    id: string;              // Box ID of the opinion
    targetProfileTokenId: string; // R5: Reputation Token ID of the user being trusted
    isTrusted: boolean;      // R8: true=trust, false=distrust
    authorTokenId: string;   // Reputation Token ID from assets[0] (who is giving the opinion)
    reputationAmount: number; // Token amount (trust weight)
    timestamp: number;       // Block timestamp
    transactionId: string;   // Transaction ID
}

// --- TIMELINE DATA STRUCTURES ---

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
    invalidations: { [sourceId: string]: FileSourceDispute[] };
    unavailabilities: { [sourceUrl: string]: UnavailableSource[] };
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
    }
}

// --- AGGREGATED DATA STRUCTURES ---

/**
 * File source with aggregated opinion data
 */
export interface FileSourceWithScore extends FileSource {
    confirmations: FileSource[];      // Other FILE_SOURCE boxes with same hash and URL
    invalidations: FileSourceDispute[]; // Negative opinions of the type file-source with the same content
    unavailabilities: UnavailableSource[]; // UNAVAILABLE_SOURCE boxes for URLs in sources

    confirmationScore: number; // Sum of reputation in confirmations
    invalidationScore: number; // Sum of reputation in invalidations
    unavailabilityScore: number; // Sum of reputation in unavailabilities

    ownerTrustScore: number; // Trust score of the source owner
}

// --- GROUPED DATA STRUCTURES ---

/**
 * Data for a unique download source (URL)
 */
export interface DownloadSourceGroup {
    sourceUrl: string;
    sources: FileSource[]; // All FILE_SOURCE boxes containing this URL
    owners: string[];      // Unique owner token IDs
    invalidations: FileSourceDispute[]; // All invalidations for all sources in this group
    unavailabilities: UnavailableSource[]; // All unavailabilities for this URL
}

/**
 * Data for a specific profile's contributions to a hash
 */
export interface ProfileSourceGroup {
    profileTokenId: string;
    sources: FileSource[]; // FILE_SOURCE boxes by this profile
    // Each source in this group will have its own invalidations and unavailabilities
}

// --- HELPER FUNCTIONS ---

/**
 * Get the primary URL from a FileSource.
 * Returns the first source entry's URL, or an empty string if no sources.
 */
export function getPrimaryUrl(source: FileSource): string {
    return source.source?.link || '';
}

/**
 * Get all URLs from a FileSource.
 * With single source entry, returns an array with one URL.
 */
export function getAllUrls(source: FileSource): string[] {
    return source.source?.link ? [source.source.link] : [];
}

/**
 * Group file sources by their download URLs.
 * A FileSource can contain multiple URLs; it will appear in each group.
 */
export function groupByDownloadSource(
    sources: FileSource[],
    invalidationsMap: Record<string, { data: FileSourceDispute[] }>,
    unavailabilitiesMap: Record<string, { data: UnavailableSource[] }>
): DownloadSourceGroup[] {
    const groups: Record<string, DownloadSourceGroup> = {};

    for (const source of sources) {
        const url = source.source?.link;
        if (!url) continue;

        if (!groups[url]) {
            groups[url] = {
                sourceUrl: url,
                sources: [],
                owners: [],
                invalidations: [],
                unavailabilities: unavailabilitiesMap[url]?.data || []
            };
        }

        // Avoid duplicating the same source in the same group
        if (!groups[url].sources.some(s => s.id === source.id)) {
            groups[url].sources.push(source);
        }
        if (!groups[url].owners.includes(source.ownerTokenId)) {
            groups[url].owners.push(source.ownerTokenId);
        }

        // Add the invalidations of this source. Sources with one opinion id share them, so each one counts once.
        for (const inv of invalidationsMap[source.id]?.data || []) {
            if (!groups[url].invalidations.some(i => i.id === inv.id)) groups[url].invalidations.push(inv);
        }
    }

    return Object.values(groups).sort((a, b) => b.sources.length - a.sources.length);
}

/**
 * Group file sources by the profile that submitted them.
 */
export function groupByProfile(sources: FileSource[]): ProfileSourceGroup[] {
    const groups: Record<string, ProfileSourceGroup> = {};

    for (const source of sources) {
        if (!groups[source.ownerTokenId]) {
            groups[source.ownerTokenId] = {
                profileTokenId: source.ownerTokenId,
                sources: []
            };
        }
        groups[source.ownerTokenId].sources.push(source);
    }

    return Object.values(groups).sort((a, b) => b.sources.length - a.sources.length);
}

/**
 * Calculate the trust score for a profile based on PROFILE_OPINION boxes.
 */
export function calculateProfileTrust(
    profileTokenId: string,
    opinions: ProfileOpinion[]
): number {
    const trust = opinions
        .filter(op => op.isTrusted)
        .reduce((sum, op) => sum + op.reputationAmount, 0);

    const distrust = opinions
        .filter(op => !op.isTrusted)
        .reduce((sum, op) => sum + op.reputationAmount, 0);

    return trust - distrust;
}

/**
 * Aggregate opinions into score data for a file source.
 */
export function aggregateSourceScore(
    source: FileSource,
    allSources: FileSource[],
    invalidations: FileSourceDispute[],
    unavailabilities: UnavailableSource[],
    profileOpinions: ProfileOpinion[] = []
): FileSourceWithScore {
    // Confirmations are other sources with the same opinion id: the same file, link and manifest flag
    const sourceUrl = source.source?.link || '';
    const confirmations = allSources.filter(s =>
        s.id !== source.id &&
        s.opinionId === source.opinionId
    );

    // Invalidations: the negative opinions with the same opinion id
    const filteredInvalidations = invalidations.filter(inv => inv.opinionId === source.opinionId);

    // Unavailabilities for the URL in this source
    const filteredUnavailabilities = unavailabilities.filter(un => un.sourceUrl === sourceUrl);

    const confirmationScore = confirmations.reduce((sum, s) => sum + s.reputationAmount, 0);
    const invalidationScore = filteredInvalidations.reduce((sum, inv) => sum + inv.reputationAmount, 0);
    const unavailabilityScore = filteredUnavailabilities.reduce((sum, un) => sum + un.reputationAmount, 0);

    const ownerTrustScore = calculateProfileTrust(source.ownerTokenId, profileOpinions);

    return {
        ...source,
        confirmations,
        invalidations: filteredInvalidations,
        unavailabilities: filteredUnavailabilities,
        confirmationScore,
        invalidationScore,
        unavailabilityScore,
        ownerTrustScore
    };
}
