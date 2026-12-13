/**
 * The opinion types of the source application.
 *
 * A type is a descriptor: tags, prose and formal. Only the formal gives its identity: the id of a type is the
 * digest of its formal, and it is the R4 of the boxes of the type. The descriptors are in
 * `src/lib/descriptors/`. A type needs no token and no deployment.
 */
import {
    parseDescriptor,
    opinionTypeFromDescriptor,
    typeRegistry,
    PROOF_DESCRIPTION_TYPE_ID,
    type OpinionType
} from 'sigma-reputation-system';

import FILE_SOURCE_DESCRIPTOR from '../descriptors/file-source.descriptor';
import UNAVAILABLE_SOURCE_DESCRIPTOR from '../descriptors/unavailable-source.descriptor';
import SOURCE_PROOF_OPINION_DESCRIPTOR from '../descriptors/source-proof-opinion.descriptor';

const fileSource = parseDescriptor(FILE_SOURCE_DESCRIPTOR);
const unavailableSource = parseDescriptor(UNAVAILABLE_SOURCE_DESCRIPTOR);
const sourceProofOpinion = parseDescriptor(SOURCE_PROOF_OPINION_DESCRIPTOR);

/** The reserve box of a proof: the type `proof-description` of the library. */
export { PROOF_DESCRIPTION_TYPE_ID };
/**
 * A place to get a file (object: Hash.type then Hash.value of the file). A negative opinion with the
 * same content says that the place does not give the file.
 */
export const FILE_SOURCE_TYPE_ID = fileSource.digest;
/** A URI gives no bytes now (object: the URI). */
export const UNAVAILABLE_SOURCE_TYPE_ID = unavailableSource.digest;
/** Trust in another proof as a publisher of sources (object: the id of the other proof). */
export const SOURCE_PROOF_OPINION_TYPE_ID = sourceProofOpinion.digest;

/** The types of the source application, to give to the library. */
export const SOURCE_TYPES: OpinionType[] = [fileSource, unavailableSource, sourceProofOpinion].map(
    (d) => opinionTypeFromDescriptor(d)
);

/** The types that the application knows: the ones of the library and its own. */
export function sourceTypes(): Map<string, OpinionType> {
    return typeRegistry(SOURCE_TYPES);
}
