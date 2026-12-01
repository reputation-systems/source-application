import { describe, it, expect } from 'vitest';
import {
    SOURCE_TYPES, sourceTypes, PROFILE_TYPE_ID, FILE_SOURCE_TYPE_ID, INVALID_FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID, PROFILE_OPINION_TYPE_ID,
} from '$lib/ergo/types';

describe('types of the source application', () => {
    it('gives each type its own id (the digest of its formal), with tags and prose', () => {
        const ids = [FILE_SOURCE_TYPE_ID, INVALID_FILE_SOURCE_TYPE_ID, UNAVAILABLE_SOURCE_TYPE_ID, PROFILE_OPINION_TYPE_ID];
        expect(new Set(ids).size).to.equal(4);
        for (const id of ids) expect(id).to.match(/^[0-9a-f]{64}$/);
        for (const t of SOURCE_TYPES) {
            expect(t.tags.length).toBeGreaterThan(0);
            expect(t.prose.length).toBeGreaterThan(0);
            expect(t.formal).to.contain('class=opinion-type');
        }
    });

    it('knows its types and the profile type of the library', () => {
        const known = sourceTypes();
        expect(known.get(FILE_SOURCE_TYPE_ID)?.name).to.equal('file-source');
        expect(known.get(PROFILE_TYPE_ID)?.name).to.equal('reputation-profile');
    });
});
