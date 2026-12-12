/**
 * Hash utility functions for source verification.
 * Supports SHA3-256, SHA-256, Keccak-256, and Blake2b.
 * Uses @noble/hashes (already a transitive dependency via @fleet-sdk/crypto).
 */

import { sha256 } from '@noble/hashes/sha256';
import { sha3_256, keccak_256 } from '@noble/hashes/sha3';
import { blake2b } from '@noble/hashes/blake2b';
import { manifestLinks } from './fileSourceContent';

/** Canonical algorithm IDs are defined as HASH(EMPTY_INPUT). */
export const HASH_ALGORITHM_IDS = {
    sha3_256: 'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a',
    blake2b256: '0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    keccak256: 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470',
} as const;

const HASH_ALGORITHM_DEFINITIONS = [
    {
        key: 'sha3_256',
        label: 'SHA3-256',
        value: HASH_ALGORITHM_IDS.sha3_256,
        aliases: ['sha3_256'],
    },
    {
        key: 'blake2b256',
        label: 'Blake2b-256',
        value: HASH_ALGORITHM_IDS.blake2b256,
        aliases: ['blake2b', 'blake2b256'],
    },
    {
        key: 'sha256',
        label: 'SHA-256',
        value: HASH_ALGORITHM_IDS.sha256,
        aliases: ['sha256'],
    },
    {
        key: 'keccak256',
        label: 'Keccak-256',
        value: HASH_ALGORITHM_IDS.keccak256,
        aliases: ['keccak256'],
    },
] as const;

/** Known hash algorithm IDs used in the application */
export const HASH_ALGORITHMS = HASH_ALGORITHM_DEFINITIONS.map(({ label, value }) => ({ label, value }));

/** All algorithm values including custom */
export const HASH_OPTIONS = [
    ...HASH_ALGORITHMS,
    { label: "Custom", value: "__custom__" },
] as const;

/** Algorithm values for search (no custom — frontend can't compute unknown algorithms) */
export const SEARCH_HASH_ALGORITHMS = HASH_ALGORITHMS;

function uint8ArrayToHex(array: Uint8Array): string {
    return [...array].map(x => x.toString(16).padStart(2, '0')).join('');
}

function getHashAlgorithmDefinition(algorithmId: string) {
    const trimmed = algorithmId.trim();
    const normalized = trimmed.toLowerCase();

    return HASH_ALGORITHM_DEFINITIONS.find(
        ({ value, aliases }) =>
            value === trimmed ||
            value === normalized ||
            (aliases as readonly string[]).includes(normalized),
    );
}

/**
 * Normalize supported aliases to canonical on-chain identifiers HASH(EMPTY_INPUT).
 */
export function normalizeHashAlgorithmId(algorithmId: string): string {
    const trimmed = algorithmId.trim();
    return getHashAlgorithmDefinition(trimmed)?.value || trimmed;
}

/**
 * Compute a hash of the given data using the specified algorithm.
 * @returns hex string of the hash, or null if algorithm is unknown/custom
 */
export function computeHash(data: Uint8Array, algorithmId: string): string | null {
    const definition = getHashAlgorithmDefinition(algorithmId);
    switch (definition?.key) {
        case 'sha256':
            return uint8ArrayToHex(sha256(data));
        case 'sha3_256':
            return uint8ArrayToHex(sha3_256(data));
        case 'keccak256':
            return uint8ArrayToHex(keccak_256(data));
        case 'blake2b256':
            // Default to 256-bit (32 bytes) output
            return uint8ArrayToHex(blake2b(data, { dkLen: 32 }));
        default:
            return null;
    }
}

/**
 * Validate a hex hash string for a given algorithm.
 * Returns null if valid, or an error message if invalid.
 */
export function validateHash(hash: string, algorithmId: string): string | null {
    if (!hash || hash.trim() === '') {
        return 'Hash cannot be empty';
    }

    const trimmed = hash.trim();

    // Check hex characters
    if (!/^[0-9a-fA-F]+$/.test(trimmed)) {
        return 'Hash must contain only hexadecimal characters (0-9, a-f)';
    }

    switch (getHashAlgorithmDefinition(algorithmId)?.key) {
        case 'sha3_256':
        case 'sha256':
        case 'keccak256':
            if (trimmed.length !== 64) {
                return `${getAlgorithmLabel(algorithmId)} hash must be exactly 64 hex characters (256-bit). Got ${trimmed.length}.`;
            }
            break;
        case 'blake2b256':
            // Hash.type and Hash.value have the same length, and the id of blake2b-256 has 32 bytes.
            if (trimmed.length !== 64) {
                return `Blake2b-256 hash must be exactly 64 hex characters (256-bit). Got ${trimmed.length}.`;
            }
            break;
        case '__custom__':
            // Custom algorithm — only validate hex and non-empty
            break;
        default:
            // Unknown algorithm id — only validate hex
            break;
    }

    return null;
}

/**
 * Get the human-readable label for an algorithm ID.
 */
export function getAlgorithmLabel(algorithmId: string): string {
    const found = getHashAlgorithmDefinition(algorithmId);
    return found ? found.label : algorithmId;
}

/**
 * Download content from a URL and compute its hash.
 * Supports a manifest (the member `manifest` of a file-source): if `manifest` is true, the URL
 * gives a text with one URI on each line, and the bytes of the file are the bytes of each URI
 * in the order of the lines.
 *
 * @param url - The URL to fetch (or the URL of the manifest)
 * @param algorithmId - Hash algorithm to use
 * @param manifest - Whether the URL gives a manifest
 * @param onProgress - Optional progress callback (current, total) for the parts of a manifest
 * @returns hex hash string
 * @throws if algorithm is custom/unknown, fetch fails, etc.
 */
export async function downloadAndHash(
    url: string,
    algorithmId: string,
    manifest: boolean = false,
    onProgress?: (current: number, total: number) => void
): Promise<string> {
    const normalizedAlgorithmId = normalizeHashAlgorithmId(algorithmId);
    if (normalizedAlgorithmId === '__custom__' || !getHashAlgorithmDefinition(normalizedAlgorithmId)) {
        throw new Error('Cannot verify: custom hash algorithm');
    }

    let data: Uint8Array;

    if (manifest) {
        // Fetch the manifest
        const manifestResponse = await fetch(url);
        if (!manifestResponse.ok) {
            throw new Error(`Failed to fetch manifest: ${manifestResponse.statusText}`);
        }
        const partUrls = manifestLinks(new Uint8Array(await manifestResponse.arrayBuffer()));

        if (partUrls.length === 0) {
            throw new Error('Manifest is empty — no URIs found');
        }

        // Download all the parts in order
        const parts: Uint8Array[] = [];
        let totalSize = 0;

        for (let i = 0; i < partUrls.length; i++) {
            if (onProgress) onProgress(i, partUrls.length);

            const partResponse = await fetch(partUrls[i]);
            if (!partResponse.ok) {
                throw new Error(`Failed to fetch part ${i + 1}/${partUrls.length}: ${partResponse.statusText}`);
            }
            const partBytes = new Uint8Array(await partResponse.arrayBuffer());
            parts.push(partBytes);
            totalSize += partBytes.length;
        }

        if (onProgress) onProgress(partUrls.length, partUrls.length);

        // Concatenate all the parts
        data = new Uint8Array(totalSize);
        let offset = 0;
        for (const part of parts) {
            data.set(part, offset);
            offset += part.length;
        }
    } else {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch file: ${response.statusText}`);
        }
        const buffer = await response.arrayBuffer();
        data = new Uint8Array(buffer);
    }

    const result = computeHash(data, normalizedAlgorithmId);
    if (result === null) {
        throw new Error(`Cannot verify: unsupported hash algorithm "${algorithmId}"`);
    }

    return result;
}
