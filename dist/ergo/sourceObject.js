/**
 * Data models for Source Application
 *
 * This module defines the core interfaces for the decentralized File Discovery
 * and Verification system built on Ergo blockchain.
 */
// --- HELPER FUNCTIONS ---
/**
 * Get the primary URL from a FileSource.
 * Returns the first source entry's URL, or an empty string if no sources.
 */
export function getPrimaryUrl(source) {
    return source.source?.link || '';
}
/**
 * Get all URLs from a FileSource.
 * With single source entry, returns an array with one URL.
 */
export function getAllUrls(source) {
    return source.source?.link ? [source.source.link] : [];
}
/**
 * Group file sources by their download URLs.
 * A FileSource can contain multiple URLs; it will appear in each group.
 */
export function groupByDownloadSource(sources, invalidationsMap, unavailabilitiesMap) {
    const groups = {};
    for (const source of sources) {
        const url = source.source?.link;
        if (!url)
            continue;
        if (!groups[url]) {
            groups[url] = {
                sourceUrl: url,
                sources: [],
                owners: [],
                invalidations: [],
                unavailabilities: unavailabilitiesMap[url]?.data || []
            };
        }
        // Avoid duplicating the same source in the same group
        if (!groups[url].sources.some(s => s.id === source.id)) {
            groups[url].sources.push(source);
        }
        if (!groups[url].owners.includes(source.ownerTokenId)) {
            groups[url].owners.push(source.ownerTokenId);
        }
        // Add the invalidations of this source. Sources with one opinion id share them, so each one counts once.
        for (const inv of invalidationsMap[source.id]?.data || []) {
            if (!groups[url].invalidations.some(i => i.id === inv.id))
                groups[url].invalidations.push(inv);
        }
    }
    return Object.values(groups).sort((a, b) => b.sources.length - a.sources.length);
}
/**
 * Group file sources by the profile that submitted them.
 */
export function groupByProfile(sources) {
    const groups = {};
    for (const source of sources) {
        if (!groups[source.ownerTokenId]) {
            groups[source.ownerTokenId] = {
                profileTokenId: source.ownerTokenId,
                sources: []
            };
        }
        groups[source.ownerTokenId].sources.push(source);
    }
    return Object.values(groups).sort((a, b) => b.sources.length - a.sources.length);
}
/**
 * Calculate the trust score for a profile based on PROFILE_OPINION boxes.
 */
export function calculateProfileTrust(profileTokenId, opinions) {
    const trust = opinions
        .filter(op => op.isTrusted)
        .reduce((sum, op) => sum + op.reputationAmount, 0);
    const distrust = opinions
        .filter(op => !op.isTrusted)
        .reduce((sum, op) => sum + op.reputationAmount, 0);
    return trust - distrust;
}
/**
 * Aggregate opinions into score data for a file source.
 */
export function aggregateSourceScore(source, allSources, invalidations, unavailabilities, profileOpinions = []) {
    // Confirmations are other sources with the same opinion id: the same file, link and manifest flag
    const sourceUrl = source.source?.link || '';
    const confirmations = allSources.filter(s => s.id !== source.id &&
        s.opinionId === source.opinionId);
    // Invalidations: the negative opinions with the same opinion id
    const filteredInvalidations = invalidations.filter(inv => inv.opinionId === source.opinionId);
    // Unavailabilities for the URL in this source
    const filteredUnavailabilities = unavailabilities.filter(un => un.sourceUrl === sourceUrl);
    const confirmationScore = confirmations.reduce((sum, s) => sum + s.reputationAmount, 0);
    const invalidationScore = filteredInvalidations.reduce((sum, inv) => sum + inv.reputationAmount, 0);
    const unavailabilityScore = filteredUnavailabilities.reduce((sum, un) => sum + un.reputationAmount, 0);
    const ownerTrustScore = calculateProfileTrust(source.ownerTokenId, profileOpinions);
    return {
        ...source,
        confirmations,
        invalidations: filteredInvalidations,
        unavailabilities: filteredUnavailabilities,
        confirmationScore,
        invalidationScore,
        unavailabilityScore,
        ownerTrustScore
    };
}
