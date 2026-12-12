import { describe, it, expect } from 'vitest';
import {
    canonicalize,
    decodeFileSourceContent,
    encodeFileSourceContent,
    fileIdFromBytes,
    fileIdToBytes,
    isSafeHref,
    isUri,
    manifestLinks,
} from '$lib/ergo/fileSourceContent';
import { HASH_ALGORITHM_IDS } from '$lib/ergo/hashUtils';

const enc = (text: string) => new TextEncoder().encode(text);
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

const TYPE = HASH_ALGORITHM_IDS.blake2b256;
const DIGEST = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

describe('the object of a file-source: Hash.type then Hash.value', () => {
    it('is the bytes of the hash type then the bytes of the digest', () => {
        const object = fileIdToBytes({ hashTypeId: TYPE, digest: DIGEST });
        expect(object.length).to.equal(64);
        expect(hex(object)).to.equal(TYPE + DIGEST);
        expect(fileIdFromBytes(object)).to.deep.equal({ hashTypeId: TYPE, digest: DIGEST });
    });

    it('needs a hash type and a digest of the same length, both in base 16', () => {
        expect(() => fileIdToBytes({ hashTypeId: TYPE, digest: DIGEST.slice(0, 32) })).toThrow(/same length/);
        expect(() => fileIdToBytes({ hashTypeId: TYPE, digest: 'zz'.repeat(32) })).toThrow();
        expect(fileIdFromBytes(new Uint8Array(3))).to.equal(null);
        expect(fileIdFromBytes(new Uint8Array())).to.equal(null);
    });
});

describe('RFC 8785', () => {
    it('sorts the names by their UTF-16 code units and writes no space', () => {
        expect(canonicalize({ b: 1, a: { d: true, c: [null, 'x'] } })).to.equal('{"a":{"c":[null,"x"],"d":true},"b":1}');
        // Test vector of the RFC (section 3.2.3): the order of the names is the order of the code units
        expect(canonicalize({ '€': 'Euro Sign', '\r': 'Carriage Return', 'דּ': 'Hebrew Letter Dalet With Dagesh', '1': 'One', '😀': 'Emoji: Grinning Face', '\u0080': 'Control', 'ö': 'Latin Small Letter O With Diaeresis' }))
            .to.equal('{"\\r":"Carriage Return","1":"One","\u0080":"Control","ö":"Latin Small Letter O With Diaeresis","€":"Euro Sign","😀":"Emoji: Grinning Face","דּ":"Hebrew Letter Dalet With Dagesh"}');
    });

    it('writes the numbers and the strings as ECMAScript does (the vectors of the RFC)', () => {
        expect(canonicalize([333333333.33333329, 1e30, 4.5, 2e-3, 1e-27])).to.equal('[333333333.3333333,1e+30,4.5,0.002,1e-27]');
        expect(canonicalize('\u000f\n"\\')).to.equal('"\\u000f\\n\\"\\\\"');
    });
});

describe('the content of a file-source', () => {
    const object = fileIdToBytes({ hashTypeId: TYPE, digest: DIGEST });

    it('is the canonical JSON with file, link and manifest', () => {
        const bytes = encodeFileSourceContent(object, 'https://example.org/f.bin', false);
        expect(new TextDecoder().decode(bytes)).to.equal(
            `{"file":"${TYPE}${DIGEST}","link":"https://example.org/f.bin","manifest":false}`
        );
        expect(decodeFileSourceContent(bytes)).to.deep.equal({
            file: TYPE + DIGEST,
            link: 'https://example.org/f.bin',
            manifest: false,
        });
    });

    it('gives the same bytes for the same claim, so the same opinion id', () => {
        const a = encodeFileSourceContent(object, 'ipfs://bafy', true);
        const b = encodeFileSourceContent(object, 'ipfs://bafy', true);
        expect(hex(a)).to.equal(hex(b));
        expect(hex(a)).to.not.equal(hex(encodeFileSourceContent(object, 'ipfs://bafy', false)));
    });

    it('does not write a link that is not a URI', () => {
        expect(() => encodeFileSourceContent(object, 'not a uri', false)).toThrow(/URI/);
        expect(() => encodeFileSourceContent(object, 'https://a b', false)).toThrow(/URI/);
    });

    it('rejects what is not canonical', () => {
        const file = TYPE + DIGEST;
        const ok = `{"file":"${file}","link":"https://x.org/a","manifest":true}`;
        expect(decodeFileSourceContent(enc(ok))).not.to.equal(null);
        // spaces
        expect(decodeFileSourceContent(enc(ok.replace(',', ', ')))).to.equal(null);
        expect(decodeFileSourceContent(enc(` ${ok}`))).to.equal(null);
        // the names are not in order
        expect(decodeFileSourceContent(enc(`{"link":"https://x.org/a","file":"${file}","manifest":true}`))).to.equal(null);
        // a name two times
        expect(decodeFileSourceContent(enc(`{"file":"00","file":"${file}","link":"https://x.org/a","manifest":true}`))).to.equal(null);
        // an escape that the canonical form does not use
        expect(decodeFileSourceContent(enc(ok.replace('https://x.org/a', 'https:\\/\\/x.org/a')))).to.equal(null);
        // upper case digits in base 16
        expect(decodeFileSourceContent(enc(ok.replace(file, file.toUpperCase())))).to.equal(null);
        // bytes that are not UTF-8
        expect(decodeFileSourceContent(new Uint8Array([0xff, 0xfe]))).to.equal(null);
        expect(decodeFileSourceContent(new Uint8Array())).to.equal(null);
    });

    it('rejects other members, other types, and a link that is not a URI', () => {
        const file = TYPE + DIGEST;
        expect(decodeFileSourceContent(enc(`{"file":"${file}","link":"https://x.org/a"}`))).to.equal(null);
        expect(decodeFileSourceContent(enc(`{"extra":1,"file":"${file}","link":"https://x.org/a","manifest":true}`))).to.equal(null);
        expect(decodeFileSourceContent(enc(`{"file":"${file}","link":"https://x.org/a","manifest":"true"}`))).to.equal(null);
        expect(decodeFileSourceContent(enc(`{"file":"${file}","link":"no uri","manifest":true}`))).to.equal(null);
        expect(decodeFileSourceContent(enc(`{"file":"abc","link":"https://x.org/a","manifest":true}`))).to.equal(null);
        expect(decodeFileSourceContent(enc(`[]`))).to.equal(null);
    });
});

describe('RFC 3986 and the links of the interface', () => {
    it('knows a URI by its syntax', () => {
        for (const ok of ['https://example.org/a?b=c#d', 'ipfs://bafy', 'magnet:?xt=urn:btih:abc', 'https://a/%7Euser']) {
            expect(isUri(ok), ok).to.equal(true);
        }
        for (const bad of ['', 'example.org/a', 'https://a b', 'https://a/%zz', '1http://a', 'https://é']) {
            expect(isUri(bad), bad).to.equal(false);
        }
    });

    it('does not open a link that runs code', () => {
        expect(isSafeHref('https://example.org')).to.equal(true);
        expect(isSafeHref('javascript:alert(1)')).to.equal(false);
        expect(isSafeHref('JavaScript:alert(1)')).to.equal(false);
        expect(isSafeHref('data:text/html,x')).to.equal(false);
    });
});

describe('the manifest', () => {
    it('gives the URIs of the lines, with no blank bytes at the start and at the end, and no empty line', () => {
        const text = enc('https://a/1\r\n  https://a/2 \t\n\n \nhttps://a/3');
        expect(manifestLinks(text)).to.deep.equal(['https://a/1', 'https://a/2', 'https://a/3']);
        expect(manifestLinks(enc(''))).to.deep.equal([]);
        expect(manifestLinks(enc('\n\n'))).to.deep.equal([]);
    });
});
