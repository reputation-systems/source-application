import { describe, it, expect } from 'vitest';
import {
    hasOpinionId,
    OPINION_TYPE_CLASS_ID,
    REPUTATION_PROOF_ID_CONCEPT_ID,
    formalValue,
} from 'sigma-reputation-system';
import {
    SOURCE_TYPES, sourceTypes, PROOF_DESCRIPTION_TYPE_ID, FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID, SOURCE_PROOF_OPINION_TYPE_ID,
} from '$lib/ergo/types';

describe('types of the source application', () => {
    it('gives each type its own id (the digest of its formal), with tags and prose', () => {
        const ids = [FILE_SOURCE_TYPE_ID, UNAVAILABLE_SOURCE_TYPE_ID, SOURCE_PROOF_OPINION_TYPE_ID];
        expect(new Set(ids).size).to.equal(3);
        expect(SOURCE_TYPES.length).to.equal(3);
        for (const id of ids) expect(id).to.match(/^[0-9a-f]{64}$/);
        for (const t of SOURCE_TYPES) {
            expect(t.tags.length).toBeGreaterThan(0);
            expect(t.prose.length).toBeGreaterThan(0);
            // The class is the id of a descriptor, not a label
            expect(formalValue(t.formal, 'class')).to.equal(OPINION_TYPE_CLASS_ID);
        }
    });

    it('has the ids of the plan (the digests of the formals of the descriptors)', () => {
        expect(FILE_SOURCE_TYPE_ID).to.equal('c196dcdfc1453774501fa332e505e9cbbf1613e39aba9335ebf5991bb9458f2c');
        expect(UNAVAILABLE_SOURCE_TYPE_ID).to.equal('4aa481344c775b641b2434486364408e5b90fb1ee2aef8751c3cf344a18ca2ad');
        expect(SOURCE_PROOF_OPINION_TYPE_ID).to.equal('02bbfcccee87a7cff1531cbf4af00590a779648bd07c2720cb3aa2030d25a9ef');
    });

    it('has no type for an invalid file source: a negative file-source takes its place', () => {
        const known = [...sourceTypes().values()].map((t) => t.name);
        expect(known).to.include('file-source');
        expect(known).to.include('source-proof-opinion');
        expect(known.some((n) => /invalid/.test(n))).to.equal(false);
    });

    it('knows its types and the proof-description type of the library', () => {
        const known = sourceTypes();
        expect(known.get(FILE_SOURCE_TYPE_ID)?.name).to.equal('file-source');
        expect(known.get(PROOF_DESCRIPTION_TYPE_ID)?.name).to.equal('proof-description');
    });

    it('gives an opinion id to file-source, and points source-proof-opinion to a proof', () => {
        const known = sourceTypes();
        expect(hasOpinionId(known.get(FILE_SOURCE_TYPE_ID)!.formal)).to.equal(true);
        expect(known.get(FILE_SOURCE_TYPE_ID)!.isRepProof).to.equal(false);
        const trust = known.get(SOURCE_PROOF_OPINION_TYPE_ID)!;
        expect(trust.isRepProof).to.equal(true);
        expect(formalValue(trust.formal, 'object')).to.equal(REPUTATION_PROOF_ID_CONCEPT_ID);
    });
});
