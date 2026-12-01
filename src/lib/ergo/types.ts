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
    REPUTATION_PROFILE_TYPE_ID,
    type OpinionType
} from 'reputation-system';

import FILE_SOURCE_DESCRIPTOR from '../descriptors/file-source.descriptor';
import INVALID_FILE_SOURCE_DESCRIPTOR from '../descriptors/invalid-file-source.descriptor';
import UNAVAILABLE_SOURCE_DESCRIPTOR from '../descriptors/unavailable-source.descriptor';
import PROFILE_OPINION_DESCRIPTOR from '../descriptors/source-profile-opinion.descriptor';

const fileSource = parseDescriptor(FILE_SOURCE_DESCRIPTOR);
const invalidFileSource = parseDescriptor(INVALID_FILE_SOURCE_DESCRIPTOR);
const unavailableSource = parseDescriptor(UNAVAILABLE_SOURCE_DESCRIPTOR);
const profileOpinion = parseDescriptor(PROFILE_OPINION_DESCRIPTOR);

/** The reserve box (profile) of a proof: the type `reputation-profile` of the library. */
export const PROFILE_TYPE_ID = REPUTATION_PROFILE_TYPE_ID;
/** A place to get a file (object: the digest of the file). */
export const FILE_SOURCE_TYPE_ID = fileSource.digest;
/** A file-source is not valid (object: the id of the box of the source). */
export const INVALID_FILE_SOURCE_TYPE_ID = invalidFileSource.digest;
/** A link is not available (object: the link). */
export const UNAVAILABLE_SOURCE_TYPE_ID = unavailableSource.digest;
/** Trust in another profile (object: the id of its proof token). */
export const PROFILE_OPINION_TYPE_ID = profileOpinion.digest;

/** The types of the source application, to give to the library. */
export const SOURCE_TYPES: OpinionType[] = [fileSource, invalidFileSource, unavailableSource, profileOpinion].map(
    (d) => opinionTypeFromDescriptor(d)
);

/** The types that the application knows: the ones of the library and its own. */
export function sourceTypes(): Map<string, OpinionType> {
    return typeRegistry(SOURCE_TYPES);
}
