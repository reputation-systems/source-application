import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { blake2b } from '@noble/hashes/blake2b';
import { r6Hex, opinionId } from 'sigma-reputation-system';
import {
    fetchFileSourcesByHash,
    fetchFileSourceDisputes,
    fetchFileSourcesByProfile,
    fetchFileSourceDisputesByProfile,
    fetchUnavailableSources,
    fetchProfileOpinions,
    fetchProfileOpinionsByAuthor,
    searchByHash,
} from '$lib/ergo/sourceFetch';
import { FILE_SOURCE_TYPE_ID, UNAVAILABLE_SOURCE_TYPE_ID, SOURCE_PROOF_OPINION_TYPE_ID } from '$lib/ergo/envs';
import { HASH_ALGORITHM_IDS } from '$lib/ergo/hashUtils';
import { encodeFileSourceContent, fileIdToBytes } from '$lib/ergo/fileSourceContent';
import { aggregateSourceScore, groupByDownloadSource } from '$lib/ergo/sourceObject';

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));
const enc = (t: string) => new TextEncoder().encode(t);

const TYPE = HASH_ALGORITHM_IDS.blake2b256;
const DIGEST = hex(blake2b(enc('the file'), { dkLen: 32 }));
const OBJECT = fileIdToBytes({ hashTypeId: TYPE, digest: DIGEST });
const TOKEN_A = 'aa'.repeat(32);
const TOKEN_B = 'bb'.repeat(32);

interface Fixture { typeId: string; token: string; amount: number; id: string; locked: boolean; positive: boolean; object: Uint8Array; content: Uint8Array; mode?: boolean }
let boxes: Fixture[] = [];
let counter = 0;

function add(typeId: string, token: string, amount: number, positive: boolean, object: Uint8Array, content: Uint8Array, extra: Partial<Fixture> = {}) {
    boxes.push({ typeId, token, amount, id: `box${++counter}`, locked: false, positive, object, content, ...extra });
}

function apiBox(b: Fixture) {
    return {
        boxId: b.id, value: 1000000, ergoTree: '', creationHeight: 1, blockId: 'block', index: 0, transactionId: `tx-${b.id}`,
        assets: [{ tokenId: b.token, amount: b.amount }],
        additionalRegisters: {
            R4: { serializedValue: '', renderedValue: b.typeId },
            R5: { serializedValue: '', renderedValue: hex(b.object) },
            R6: { serializedValue: r6Hex(b.locked, b.mode ?? false), renderedValue: '' },
            R8: { serializedValue: '', renderedValue: String(b.positive) },
            R9: { serializedValue: '', renderedValue: hex(b.content) },
        },
    };
}

/** The explorer: it filters by R4, R5 and the token, as the search of the library asks. */
function fakeExplorer() {
    return vi.fn(async (url: string, init?: any) => {
        if (String(url).includes('/api/v1/blocks/')) {
            return { ok: true, json: async () => ({ block: { header: { timestamp: 1700000000000 } } }) };
        }
        const body = JSON.parse(init.body);
        const r4 = body.registers.R4 as string | undefined;
        const r5 = body.registers.R5 as string | undefined;
        const token = body.assets[0] as string | undefined;
        const items = boxes
            .filter((b) => !r4 || b.typeId === r4)
            .filter((b) => !r5 || hex(b.object) === r5)
            .filter((b) => !token || b.token === token)
            .map(apiBox);
        return { ok: true, json: async () => ({ items }) };
    });
}

const content = (link: string, manifest = false) => encodeFileSourceContent(OBJECT, link, manifest);

beforeEach(() => {
    boxes = [];
    vi.stubGlobal('fetch', fakeExplorer());
    vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('reading file-source opinions', () => {
    it('gives the sources of a file: positive opinions with the object Hash.type then Hash.value', async () => {
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 5, true, OBJECT, content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_B, 2, true, OBJECT, content('https://a.example/f'));
        // another file
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, fileIdToBytes({ hashTypeId: TYPE, digest: 'cd'.repeat(32) }),
            encodeFileSourceContent(fileIdToBytes({ hashTypeId: TYPE, digest: 'cd'.repeat(32) }), 'https://other', false));

        const sources = await fetchFileSourcesByHash(DIGEST, 'https://explorer', TYPE);
        expect(sources.map((s) => s.ownerTokenId).sort()).to.deep.equal([TOKEN_A, TOKEN_B]);
        const first = sources.find((s) => s.ownerTokenId === TOKEN_A)!;
        expect(first).to.include({ fileHash: DIGEST, hashFunctionId: TYPE, reputationAmount: 5, timestamp: 1700000000000, isLocked: false });
        expect(first.source).to.deep.equal({ link: 'https://a.example/f', manifest: false });
        // the id of the opinion is the digest of the bytes of the content: two owners, one claim
        expect(first.opinionId).to.equal(hex(opinionId(content('https://a.example/f'))));
        expect(sources.every((s) => s.opinionId === first.opinionId)).to.equal(true);
    });

    it('looks for each known hash function when it has no hash type', async () => {
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, OBJECT, content('https://a.example/f'));
        expect((await fetchFileSourcesByHash(DIGEST, 'https://explorer')).length).to.equal(1);
        // the same digest with another hash function is another file
        expect((await fetchFileSourcesByHash(DIGEST, 'https://explorer', HASH_ALGORITHM_IDS.sha256)).length).to.equal(0);
    });

    it('does not use a box whose content is not canonical, or whose member file is not the object', async () => {
        const good = new TextDecoder().decode(content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, OBJECT, enc(good.replace(',', ', ')));
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, OBJECT, enc(good.replace('"link"', '"url"')));
        const otherFile = encodeFileSourceContent(fileIdToBytes({ hashTypeId: TYPE, digest: 'cd'.repeat(32) }), 'https://a.example/f', false);
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, OBJECT, otherFile);
        // mode id: R9 is the digest of a content that this application cannot read
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, OBJECT, opinionId(content('https://a.example/f')), { mode: true });
        // an object that is not Hash.type then Hash.value
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, true, new Uint8Array(3), content('https://a.example/f'));
        expect(await fetchFileSourcesByHash(DIGEST, 'https://explorer', TYPE)).to.deep.equal([]);
    });

    it('takes a negative opinion with the same content as the dispute of the source (no invalid-file-source type)', async () => {
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 5, true, OBJECT, content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 3, true, OBJECT, content('https://b.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_B, 4, false, OBJECT, content('https://a.example/f'));

        const sources = await fetchFileSourcesByHash(DIGEST, 'https://explorer', TYPE);
        expect(sources.length).to.equal(2);
        const disputes = await fetchFileSourceDisputes(DIGEST, 'https://explorer', TYPE);
        expect(disputes.length).to.equal(1);
        expect(disputes[0]).to.include({ authorTokenId: TOKEN_B, reputationAmount: 4 });

        const result = await searchByHash(DIGEST, 'https://explorer', TYPE);
        const sourceA = result.sources.find((s) => s.source.link === 'https://a.example/f')!;
        const sourceB = result.sources.find((s) => s.source.link === 'https://b.example/f')!;
        expect(result.invalidations[sourceA.id].map((d) => d.authorTokenId)).to.deep.equal([TOKEN_B]);
        expect(result.invalidations[sourceB.id]).to.equal(undefined);

        const scored = aggregateSourceScore(sourceA, result.sources, result.invalidations[sourceA.id]!, []);
        expect(scored.invalidationScore).to.equal(4);
        expect(aggregateSourceScore(sourceB, result.sources, [], []).invalidationScore).to.equal(0);

        const groups = groupByDownloadSource(
            result.sources,
            Object.fromEntries(Object.entries(result.invalidations).map(([id, data]) => [id, { data }])),
            {}
        );
        expect(groups.find((g) => g.sourceUrl === 'https://a.example/f')!.invalidations.length).to.equal(1);
    });

    it('counts the confirmations of one claim once for each owner, and a dispute once for the group', async () => {
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 5, true, OBJECT, content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_B, 2, true, OBJECT, content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, 'cc'.repeat(32), 1, false, OBJECT, content('https://a.example/f'));
        const result = await searchByHash(DIGEST, 'https://explorer', TYPE);
        const [s1, s2] = result.sources;
        expect(aggregateSourceScore(s1, result.sources, result.invalidations[s1.id], []).confirmationScore)
            .to.equal(s2.reputationAmount);
        const groups = groupByDownloadSource(
            result.sources,
            Object.fromEntries(Object.entries(result.invalidations).map(([id, data]) => [id, { data }])),
            {}
        );
        expect(groups.length).to.equal(1);
        expect(groups[0].invalidations.length).to.equal(1);
    });

    it('gives the sources and the disputes of a profile', async () => {
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 5, true, OBJECT, content('https://a.example/f'));
        add(FILE_SOURCE_TYPE_ID, TOKEN_A, 1, false, OBJECT, content('https://b.example/f', true));
        add(FILE_SOURCE_TYPE_ID, TOKEN_B, 1, true, OBJECT, content('https://c.example/f'));
        const sources = await fetchFileSourcesByProfile(TOKEN_A, 50, 'https://explorer');
        expect(sources.map((s) => s.source.link)).to.deep.equal(['https://a.example/f']);
        const disputes = await fetchFileSourceDisputesByProfile(TOKEN_A, 50, 'https://explorer');
        expect(disputes.map((d) => d.source)).to.deep.equal([{ link: 'https://b.example/f', manifest: true }]);
    });
});

describe('reading the other types', () => {
    it('gives the unavailable opinions of a URI: the object is the URI as UTF-8, and the opinion is negative', async () => {
        add(UNAVAILABLE_SOURCE_TYPE_ID, TOKEN_A, 2, false, enc('https://a.example/f'), new Uint8Array());
        add(UNAVAILABLE_SOURCE_TYPE_ID, TOKEN_B, 1, false, enc('https://other.example/f'), new Uint8Array());
        const found = await fetchUnavailableSources('https://a.example/f', 'https://explorer');
        expect(found.map((u) => [u.sourceUrl, u.authorTokenId, u.reputationAmount])).to.deep.equal([['https://a.example/f', TOKEN_A, 2]]);
        expect(await fetchUnavailableSources('', 'https://explorer')).to.deep.equal([]);
    });

    it('gives the opinions about a proof: the object is the id of the other proof, 32 bytes', async () => {
        add(SOURCE_PROOF_OPINION_TYPE_ID, TOKEN_A, 3, true, unhex(TOKEN_B), new Uint8Array());
        add(SOURCE_PROOF_OPINION_TYPE_ID, 'cc'.repeat(32), 1, false, unhex(TOKEN_B), new Uint8Array());
        add(SOURCE_PROOF_OPINION_TYPE_ID, TOKEN_B, 1, true, unhex(TOKEN_A), new Uint8Array());
        // an object that is not the id of a proof
        add(SOURCE_PROOF_OPINION_TYPE_ID, TOKEN_A, 1, true, enc('short'), new Uint8Array());

        const received = await fetchProfileOpinions(TOKEN_B, 'https://explorer');
        expect(received.map((o) => [o.authorTokenId, o.isTrusted, o.targetProfileTokenId]).sort())
            .to.deep.equal([[TOKEN_A, true, TOKEN_B], ['cc'.repeat(32), false, TOKEN_B]].sort());
        expect(await fetchProfileOpinions('not an id', 'https://explorer')).to.deep.equal([]);

        const given = await fetchProfileOpinionsByAuthor(TOKEN_A, 'https://explorer');
        expect(given.map((o) => o.targetProfileTokenId)).to.deep.equal([TOKEN_B]);
    });
});
