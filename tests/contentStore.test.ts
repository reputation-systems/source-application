import { describe, it, expect } from 'vitest';
import { blake2b } from '@noble/hashes/blake2b';
import { sha256 } from '@noble/hashes/sha256';
import { createFileSourceContentStore, type ContentStore } from '$lib/ergo/contentStore';
import { HASH_ALGORITHM_IDS } from '$lib/ergo/hashUtils';
import type { FileSource } from '$lib/ergo/sourceObject';

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const enc = (t: string) => new TextEncoder().encode(t);
const bytes = enc('a large content');
const digest = hex(blake2b(bytes, { dkLen: 32 }));

function source(link: string, manifest = false, hashFunctionId: string = HASH_ALGORITHM_IDS.blake2b256, fileHash = digest): FileSource {
    return {
        id: link, fileHash, hashFunctionId, opinionId: link, ownerTokenId: 't', reputationAmount: 1, timestamp: 0,
        isLocked: false, transactionId: 'x', source: { link, manifest },
    };
}

const files: Record<string, Uint8Array> = {
    'https://good.example/f': bytes,
    'https://fake.example/f': enc('not the file'),
    'https://big.example/f': new Uint8Array(100),
    'https://parts.example/manifest': enc('https://parts.example/1\n  https://parts.example/2 \r\n\nhttps://parts.example/3'),
    'https://parts.example/1': bytes.slice(0, 4),
    'https://parts.example/2': bytes.slice(4, 9),
    'https://parts.example/3': bytes.slice(9),
};
const fakeFetch = (async (url: string) =>
    files[url] ? ({ ok: true, arrayBuffer: async () => files[url].buffer.slice(files[url].byteOffset, files[url].byteOffset + files[url].byteLength) }) : ({ ok: false })) as any;

function store(sources: FileSource[], extra: object = {}): ContentStore {
    return createFileSourceContentStore({ explorerUri: 'x', fetch: fakeFetch, findSources: async () => sources, ...extra });
}

describe('FILE_SOURCE content store', () => {
    it('skips a false source and uses the first one whose bytes have the digest', async () => {
        const s = store([source('https://fake.example/f'), source('https://good.example/f')]);
        expect(await s.getByDigest(HASH_ALGORITHM_IDS.blake2b256, digest)).to.deep.equal(bytes);
    });

    it('never gives bytes whose digest is not the digest asked', async () => {
        const s = store([source('https://fake.example/f'), source('https://down.example/f')]);
        expect(await s.getByDigest(HASH_ALGORITHM_IDS.blake2b256, digest)).to.equal(null);
        // the same bytes are not the file when the digest asked is another one
        const other = store([source('https://good.example/f')]);
        expect(await other.getByDigest(HASH_ALGORITHM_IDS.blake2b256, 'ab'.repeat(32))).to.equal(null);
    });

    it('verifies the digest with the hash function of the hash type', async () => {
        const sha = hex(sha256(bytes));
        const s = store([source('https://good.example/f', false, HASH_ALGORITHM_IDS.sha256, sha)]);
        expect(await s.getByDigest(HASH_ALGORITHM_IDS.sha256, sha)).to.deep.equal(bytes);
        // a sha-256 digest is not a blake2b-256 digest of the same bytes
        expect(await s.getByDigest(HASH_ALGORITHM_IDS.blake2b256, sha)).to.equal(null);
    });

    it('gives nothing for a hash type that it cannot compute', async () => {
        const s = store([source('https://good.example/f')]);
        expect(await s.getByDigest('ab'.repeat(32), digest)).to.equal(null);
    });

    it('joins the bytes of the URIs of a manifest, in the order of the lines', async () => {
        const s = store([source('https://parts.example/manifest', true)]);
        expect(await s.getByDigest(HASH_ALGORITHM_IDS.blake2b256, digest)).to.deep.equal(bytes);
    });

    it('does not use a manifest with a part that fails, or a content over the maximum', async () => {
        files['https://broken.example/manifest'] = enc('https://parts.example/1\nhttps://down.example/2');
        const broken = store([source('https://broken.example/manifest', true)]);
        expect(await broken.getByDigest(HASH_ALGORITHM_IDS.blake2b256, digest)).to.equal(null);
        const small = store([source('https://good.example/f')], { maxBytes: 4 });
        expect(await small.getByDigest(HASH_ALGORITHM_IDS.blake2b256, digest)).to.equal(null);
    });

    it('has the resolve of the ContentStore of sigma-reputation-system: the hash is blake2b-256', async () => {
        const s = store([source('https://good.example/f')]);
        expect(await s.resolve(digest)).to.deep.equal(bytes);
        expect(await s.resolve(digest.toUpperCase())).to.deep.equal(bytes);
    });

    it('publish checks the availability and does not make a box', async () => {
        await expect(store([source('https://good.example/f')]).publish(bytes, digest)).resolves.toBeUndefined();
        await expect(store([]).publish(bytes, digest)).rejects.toThrow(/not available/);
    });
});
