/**
 * The opinion types of the source application.
 *
 * A type is a descriptor: tags, prose and formal. Only the formal gives its identity: the id of a type is the
 * digest of its formal, and it is the R4 of the boxes of the type. The descriptors are in
 * `src/lib/descriptors/`. A type needs no token and no deployment.
 */
import { PROOF_DESCRIPTION_TYPE_ID, type OpinionType } from 'sigma-reputation-system';
/** The reserve box of a proof: the type `proof-description` of the library. */
export { PROOF_DESCRIPTION_TYPE_ID };
/**
 * A place to get a file (object: Hash.type then Hash.value of the file). A negative opinion with the
 * same content says that the place does not give the file.
 */
export declare const FILE_SOURCE_TYPE_ID: string;
/** A URI gives no bytes now (object: the URI). */
export declare const UNAVAILABLE_SOURCE_TYPE_ID: string;
/** Trust in another proof as a publisher of sources (object: the id of the other proof). */
export declare const SOURCE_PROOF_OPINION_TYPE_ID: string;
/** The types of the source application, to give to the library. */
export declare const SOURCE_TYPES: OpinionType[];
/** The types that the application knows: the ones of the library and its own. */
export declare function sourceTypes(): Map<string, OpinionType>;
