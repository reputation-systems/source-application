import { describe, it, expect } from 'vitest';
import { blake2b } from '@noble/hashes/blake2b';
import { createFileSourceContentStore } from '$lib/ergo/contentStore';
import { HASH_ALGORITHM_IDS } from '$lib/ergo/hashUtils';
import type { FileSource } from '$lib/ergo/sourceObject';

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const bytes = new TextEncoder().encode('a large content');
const digest = hex(blake2b(bytes, { dkLen: 32 }));

function source(url: string, weight: number, hashFunctionId = HASH_ALGORITHM_IDS.blake2b256, chunked = false): FileSource {
    return {
        id: url, fileHash: digest, hashFunctionId, ownerTokenId: 't', reputationAmount: weight, timestamp: 0,
        isLocked: false, transactionId: 'x',
        source: { hashFunctionId, contentFormat: '', contentHash: digest, rawFormat: '', urlLink: url, isChunked: chunked },
    };
}

const files: Record<string, Uint8Array> = {
    'https://good.example/f': bytes,
    'https://fake.example/f': new TextEncoder().encode('not the file'),
};
const fakeFetch = (async (url: string) =>
    files[url] ? ({ ok: true, arrayBuffer: async () => files[url].buffer.slice(files[url].byteOffset, files[url].byteOffset + files[url].byteLength) }) : ({ ok: false })) as any;

describe('FILE_SOURCE content store', () => {
    it('skips a false source and uses the first one whose bytes have the digest', async () => {
        const store = createFileSourceContentStore({
            explorerUri: 'x',
            fetch: fakeFetch,
            // the false source has more weight, so it is tried first
            findSources: async () => [source('https://good.example/f', 1), source('https://fake.example/f', 10)],
        });
        expect(await store.resolve(digest)).to.deep.equal(bytes);
    });

    it('does not use sources with another hash function, chunked sources, or links that fail', async () => {
        const store = createFileSourceContentStore({
            explorerUri: 'x',
            fetch: fakeFetch,
            findSources: async () => [
                source('https://good.example/f', 1, HASH_ALGORITHM_IDS.sha256),
                source('https://good.example/f', 2, HASH_ALGORITHM_IDS.blake2b256, true),
                source('https://down.example/f', 3),
            ],
        });
        expect(await store.resolve(digest)).to.equal(null);
    });

    it('publish checks the availability and does not make a box', async () => {
        const available = createFileSourceContentStore({ explorerUri: 'x', fetch: fakeFetch, findSources: async () => [source('https://good.example/f', 1)] });
        await expect(available.publish(bytes, digest)).resolves.toBeUndefined();

        const missing = createFileSourceContentStore({ explorerUri: 'x', fetch: fakeFetch, findSources: async () => [] });
        await expect(missing.publish(bytes, digest)).rejects.toThrow(/not available/);
    });
});
