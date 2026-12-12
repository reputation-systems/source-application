import { type FileSource, type FileSourceDispute, type ProfileOpinion, type SearchResult, type ProfileData, type UnavailableSource } from './sourceObject';
/**
 * Fetch all the sources (positive opinions of the type file-source) of a file.
 * The file is the digest and the hash function that made it. Without the hash function, the
 * result has the sources of the file with each hash function that the application knows.
 */
export declare function fetchFileSourcesByHash(fileHash: string, explorerUri: string, hashFunctionId?: string): Promise<FileSource[]>;
/**
 * Fetch all the negative opinions of the type file-source of a file. A negative opinion with the
 * same content as a source (the same opinion id) says that the place does not give the file.
 */
export declare function fetchFileSourceDisputes(fileHash: string, explorerUri: string, hashFunctionId?: string): Promise<FileSourceDispute[]>;
/**
 * Fetch all UNAVAILABLE_SOURCE boxes for a specific URL.
 * The object is the URI as UTF-8 bytes, and the opinion is always negative.
 */
export declare function fetchUnavailableSources(sourceUrl: string, explorerUri: string): Promise<UnavailableSource[]>;
/**
 * Fetch all PROFILE_OPINION boxes targeting a specific profile.
 * The type is `source-proof-opinion`: its object is the id of the other proof.
 * Returns all trust/distrust opinions for this profile.
 */
export declare function fetchProfileOpinions(profileTokenId: string, explorerUri: string): Promise<ProfileOpinion[]>;
/**
 * Fetch all the sources (positive opinions of the type file-source) of a specific profile.
 */
export declare function fetchFileSourcesByProfile(profileTokenId: string, limit: number | undefined, explorerUri: string): Promise<FileSource[]>;
/**
 * Fetch all the negative opinions of the type file-source of a specific profile.
 */
export declare function fetchFileSourceDisputesByProfile(profileTokenId: string, limit: number | undefined, explorerUri: string): Promise<FileSourceDispute[]>;
/**
 * Fetch all UNAVAILABLE_SOURCE boxes created by a specific profile.
 */
export declare function fetchUnavailableSourcesByProfile(profileTokenId: string, limit: number | undefined, explorerUri: string): Promise<UnavailableSource[]>;
/**
 * Fetch all PROFILE_OPINION boxes created by a specific profile.
 */
export declare function fetchProfileOpinionsByAuthor(authorTokenId: string, explorerUri: string): Promise<ProfileOpinion[]>;
/**
 * Load file sources by hash.
 * The invalidations of a source are the negative opinions of the type file-source that have its opinion id.
 */
export declare function searchByHash(fileHash: string, explorerUri: string, hashFunctionId?: string): Promise<SearchResult>;
/**
 * Load all data related to a profile.
 */
export declare function loadProfileData(profileTokenId: string, explorerUri: string): Promise<ProfileData>;
