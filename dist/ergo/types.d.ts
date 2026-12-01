/**
 * The opinion types of the source application.
 *
 * A type is a descriptor: tags, prose and formal. Only the formal gives its identity: the id of a type is the
 * digest of its formal, and it is the R4 of the boxes of the type. The descriptors are in
 * `src/lib/descriptors/`. A type needs no token and no deployment.
 */
import { type OpinionType } from 'reputation-system';
/** The reserve box (profile) of a proof: the type `reputation-profile` of the library. */
export declare const PROFILE_TYPE_ID: string;
/** A place to get a file (object: the digest of the file). */
export declare const FILE_SOURCE_TYPE_ID: string;
/** A file-source is not valid (object: the id of the box of the source). */
export declare const INVALID_FILE_SOURCE_TYPE_ID: string;
/** A link is not available (object: the link). */
export declare const UNAVAILABLE_SOURCE_TYPE_ID: string;
/** Trust in another profile (object: the id of its proof token). */
export declare const PROFILE_OPINION_TYPE_ID: string;
/** The types of the source application, to give to the library. */
export declare const SOURCE_TYPES: OpinionType[];
/** The types that the application knows: the ones of the library and its own. */
export declare function sourceTypes(): Map<string, OpinionType>;
