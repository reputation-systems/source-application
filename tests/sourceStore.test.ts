import { describe, it, expect, vi, beforeEach } from 'vitest';
import { blake2b } from '@noble/hashes/blake2b';

const calls = vi.hoisted(() => ({
    create_opinion: [] as any[][],
    update_opinion: [] as any[][],
    create_proof: [] as any[][],
}));

vi.mock('sigma-reputation-system', async (importOriginal) => {
    const original = await importOriginal<typeof import('sigma-reputation-system')>();
    return {
        ...original,
        create_opinion: vi.fn(async (...args: any[]) => { calls.create_opinion.push(args); return 'tx-opinion'; }),
        update_opinion: vi.fn(async (...args: any[]) => { calls.update_opinion.push(args); return 'tx-update'; }),
        create_proof: vi.fn(async (...args: any[]) => { calls.create_proof.push(args); return 'tx-proof'; }),
    };
});

import { opinionId, PROOF_DESCRIPTION_TYPE_ID } from 'sigma-reputation-system';
import {
    addFileSource,
    confirmSource,
    createProfileBox,
    disputeFileSource,
    markUnavailableSource,
    publishFileSource,
    trustProfile,
    updateFileSource,
} from '$lib/ergo/sourceStore';
import { FILE_SOURCE_TYPE_ID, UNAVAILABLE_SOURCE_TYPE_ID, SOURCE_PROOF_OPINION_TYPE_ID, PROOF_TOTAL_SUPPLY } from '$lib/ergo/envs';
import { HASH_ALGORITHM_IDS } from '$lib/ergo/hashUtils';
import { decodeFileSourceContent, fileIdToBytes } from '$lib/ergo/fileSourceContent';
import type { FileSource } from '$lib/ergo/sourceObject';

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const enc = (t: string) => new TextEncoder().encode(t);
const TOKEN = 'aa'.repeat(32);
const TYPE = HASH_ALGORITHM_IDS.blake2b256;
const DIGEST = '11'.repeat(32);

const reserve = { box_id: 'reserve', object_pointer: TOKEN, box: { boxId: 'reserve' } } as any;
const owned = { box_id: 'old', object_pointer: TYPE + DIGEST, box: { boxId: 'old' } } as any;
const proof = { token_id: TOKEN, current_boxes: [reserve, owned] } as any;

beforeEach(() => {
    calls.create_opinion.length = 0;
    calls.update_opinion.length = 0;
    calls.create_proof.length = 0;
    vi.spyOn(console, 'log').mockImplementation(() => {});
});


describe('writing the opinions of the source application', () => {
    it('adds a source: positive, object Hash.type then Hash.value, canonical content, mode inline, not locked', async () => {
        const tx = await addFileSource(DIGEST, TYPE, { link: 'https://a.example/f', manifest: false }, proof, 'https://explorer');
        expect(tx).to.equal('tx-opinion');
        const call = calls.create_opinion[0];
        expect(call[1]).to.equal(1);
        expect(call[2]).to.equal(FILE_SOURCE_TYPE_ID);
        const object = call[3] as Uint8Array;
        expect(hex(object)).to.equal(TYPE + DIGEST);
        expect(call[4]).to.equal(true);
        expect(call[5]).to.equal(`{"file":"${TYPE}${DIGEST}","link":"https://a.example/f","manifest":false}`);
        expect(call[6]).to.equal(false);
        expect(call[7]).to.equal(reserve);
        expect(call[9]).to.deep.equal({ content_mode: 'inline' });
    });

    it('uses blake2b-256 when the hash function is not given, and refuses a link that is not a URI', async () => {
        await addFileSource(DIGEST, '', { link: 'https://a.example/f', manifest: true }, proof, 'x');
        expect(hex(calls.create_opinion[0][3])).to.equal(TYPE + DIGEST);
        await expect(addFileSource(DIGEST, TYPE, { link: 'no uri', manifest: false }, proof, 'x')).rejects.toThrow(/URI/);
        await expect(addFileSource('11'.repeat(16), TYPE, { link: 'https://a.example/f', manifest: false }, proof, 'x')).rejects.toThrow(/same length/);
        await expect(addFileSource(DIGEST, TYPE, { link: 'https://a.example/f', manifest: false }, null, 'x')).rejects.toThrow(/proof is required/);
    });

    it('disputes a source with a negative opinion of the same type, object and content: the same opinion id', async () => {
        const entry = { link: 'https://a.example/f', manifest: false };
        await addFileSource(DIGEST, TYPE, entry, proof, 'x');
        const published = calls.create_opinion[0];
        const source = {
            id: 'b', fileHash: DIGEST, hashFunctionId: TYPE, source: entry,
            opinionId: hex(opinionId(enc(published[5]))),
        } as FileSource;

        await disputeFileSource(source, proof, 'x');
        const dispute = calls.create_opinion[1];
        expect(dispute[2]).to.equal(FILE_SOURCE_TYPE_ID);
        expect(hex(dispute[3])).to.equal(hex(published[3]));
        expect(dispute[4]).to.equal(false);
        expect(dispute[5]).to.equal(published[5]);

        await expect(disputeFileSource({ ...source, opinionId: '00'.repeat(32) }, proof, 'x')).rejects.toThrow(/not the content/);
    });

    it('confirms with the same content, and once for each owner', async () => {
        const entry = { link: 'https://a.example/f', manifest: false };
        const mine = { source: entry, ownerTokenId: TOKEN } as FileSource;
        await expect(confirmSource(DIGEST, TYPE, entry, proof, [mine], 'x')).rejects.toThrow(/already confirmed/);
        // the same link with a manifest is another claim
        await confirmSource(DIGEST, TYPE, { ...entry, manifest: true }, proof, [mine], 'x');
        expect(calls.create_opinion.length).to.equal(1);
    });

    it('updates the link of a box with the content of the new link, for the file of the box', async () => {
        await updateFileSource('old', { link: 'https://new.example/f', manifest: false }, proof, 'x');
        const call = calls.update_opinion[0];
        expect(call[1]).to.equal(owned);
        expect(call[2]).to.equal(true);
        expect(decodeFileSourceContent(enc(call[3]))).to.deep.equal({ file: TYPE + DIGEST, link: 'https://new.example/f', manifest: false });
        expect(call[8]).to.deep.equal({ content_mode: 'inline' });
        await expect(updateFileSource('nobody', { link: 'https://x.example', manifest: false }, proof, 'x')).rejects.toThrow(/not found/);
    });

    it('publishes the source of a content: the id of the file is the digest of the bytes, with the link of the publisher', async () => {
        const content = enc('the bytes of a content');
        const digest = hex(blake2b(content, { dkLen: 32 }));
        await publishFileSource(content, 'https://me.example/content', proof, 'x');
        const call = calls.create_opinion[0];
        expect(call[2]).to.equal(FILE_SOURCE_TYPE_ID);
        expect(hex(call[3])).to.equal(TYPE + digest);
        expect(call[4]).to.equal(true);
        expect(decodeFileSourceContent(enc(call[5]))).to.deep.equal({ file: TYPE + digest, link: 'https://me.example/content', manifest: false });

        // with a signer, a manifest and another hash function
        const signer = { name: 'signer' } as any;
        await publishFileSource(content, 'https://me.example/manifest', proof, 'x', { manifest: true, hashFunctionId: HASH_ALGORITHM_IDS.sha256, signer });
        const second = calls.create_opinion[1];
        expect(second[8]).to.equal(signer);
        expect(hex(second[3]).startsWith(HASH_ALGORITHM_IDS.sha256)).to.equal(true);
        expect(decodeFileSourceContent(enc(second[5]))!.manifest).to.equal(true);

        await expect(publishFileSource(content, 'https://me.example/c', proof, 'x', { hashFunctionId: 'ab'.repeat(32) })).rejects.toThrow(/unsupported hash/);
    });

    it('marks a URI unavailable: the object is the URI as UTF-8, negative, no content', async () => {
        await markUnavailableSource('https://a.example/f', proof, 'x');
        const call = calls.create_opinion[0];
        expect(call[2]).to.equal(UNAVAILABLE_SOURCE_TYPE_ID);
        expect(new TextDecoder().decode(call[3])).to.equal('https://a.example/f');
        expect(call[4]).to.equal(false);
        expect(call[5]).to.equal(null);
    });

    it('trusts a proof: the object is the id of the proof in bytes', async () => {
        await trustProfile('bb'.repeat(32), true, proof, 'x');
        const call = calls.create_opinion[0];
        expect(call[2]).to.equal(SOURCE_PROOF_OPINION_TYPE_ID);
        expect(call[3]).to.deep.equal({ hex: 'bb'.repeat(32) });
        expect(call[4]).to.equal(true);
        expect(call[5]).to.equal(null);
    });

    it('creates the proof with the description type of the library', async () => {
        await createProfileBox('https://explorer');
        expect(calls.create_proof[0].slice(0, 4)).to.deep.equal(['https://explorer', PROOF_TOTAL_SUPPLY, PROOF_DESCRIPTION_TYPE_ID, { name: 'Anon' }]);
    });
});
