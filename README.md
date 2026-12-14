# Source Application

## Overview

This repository describes a **decentralized File Discovery and Verification application** built on the Ergo blockchain, utilizing the **Ergo Reputation System**. The app acts as a decentralized directory that maps **file hashes** (Blake2b256) to **download sources** (URLs, IPFS CIDs, Magnet links).

Resources on the web are dynamic: links rot, servers go down, and files are moved. Therefore, in this application, **objects are unlocked** (the first Boolean of `R6` is `false`). This allows authors to update URLs when they break, and allows users to update their opinions (vote changes) as the quality of a source changes over time.

# Core Concepts

## Boxes and Registers

Every object is an Ergo box that follows the common reputation-proof contract.

* **Token(0)**: `(repTokenId, amount)` — The reputation token protecting this contract.
* **R4**: `Coll[Byte]` -> the digest of the formal of the opinion type (identifies the object type; see *Types* below).
* **R6**: `(Boolean, (Boolean, Boolean))` -> `(locked, (object_digest, content_digest))`. `locked` is always `false` in this app, and `object_digest` is always `false` (R5 is the object). `content_digest` is the mode of R9: `false` if R9 holds the content (the source entry), `true` if it holds the digest of the content. This application publishes in mode inline (`false`), and it does not read a FILE_SOURCE in mode `id`.
* **R7**: `Coll[Byte]` -> `propositionBytes` (Owner).

## Types

The types of the application are descriptors in `src/lib/descriptors/`. Each descriptor has **tags**, **prose** and a **formal**. Only the formal gives the identity: the id of a type is the blake2b-256 digest of its formal, and it is the R4 of its boxes. A type has no token and no deployment, and a change to the formal gives another type. `src/lib/ergo/types.ts` reads the descriptors and gives the ids.

| Type | Descriptor | R5 (object) | R8 | R9 (content) |
| --- | --- | --- | --- | --- |
| `proof-description` | library `sigma-reputation-system` | the id of the proof token | always `true` | the description of the proof |
| `file-source` | `file-source.descriptor` | `Hash.type` then `Hash.value` of the file | positive: a source. Negative: a dispute | canonical JSON: `file`, `link`, `manifest` |
| `unavailable-source` | `unavailable-source.descriptor` | the link (UTF-8) | always `false` | empty |
| `source-proof-opinion` | `source-proof-opinion.descriptor` | the id of the proof token of the other proof | trust / distrust | empty |

## Content by digest

A `file-source` box gives where to download a file by its digest, so it can be the place for the content of a box of another reputation proof in mode `id` (R9 holds the blake2b-256 digest, and the content does not fit in the box). `createFileSourceContentStore({ explorerUri })` gives a `ContentStore` for the `sigma-reputation-system` library: `getByDigest(hashType, digest)` and `resolve(digest)` download the file from the links of the `file-source` boxes and use only bytes whose digest is the one asked. `publish` checks that the content is available. To make the content available, the author uploads the file and calls `publishFileSource(content, link, proof, explorerUri)`. The author waits for the confirmation, and then makes the opinion in mode `id`: two transactions that spend the same proof box cannot be in the mempool together.

---

## 1. FILE_SOURCE (The Link)

A `file-source` opinion says that a place gives a file.

* **R4**: the type `file-source`
* **R5**: `Hash.type` then `Hash.value` of the file (celaut.proto). **This is the anchor.** Users search by the digest.
* **R6**: `(false, (false, false))` (Unlocked, mode inline). If the link dies, the owner spends this box and outputs a new one with the *same* R5 but another R9 (the new link).
* **R8**: `true`: the place gives the file (a source). `false`: the place does not give the file (a dispute).
* **R9**: the content, a JSON object in the canonical form of RFC 8785, with these members:
  * `file` — the object (R5) in base 16
  * `link` — a URI (RFC 3986) of a resource that gives the bytes
  * `manifest` — `false`: the link gives the bytes of the file. `true`: the link gives a text with one URI on each line, and the bytes of the file are the bytes of each URI in the order of the lines

The id of an opinion is the blake2b-256 digest of its content. A reader does not use content in another form, because two forms of one content would give two ids to one claim.

## 2. Opinions about a source (Item Verification)

An opinion about a source is a `file-source` box with the same object and the same content as the source. It has the same opinion id as the source, so a reader adds its weight to the weight of the source.

* **Confirm** (`confirmSource`): R8 is `true`. The weight of the source increases.
* **Dispute** (`disputeFileSource`): R8 is `false`. It says that the place does not give the file.
* **R6**: `(false, (false, false))` (Unlocked). The author can change their mind: if a file stops working, they can spend their box and output a new one with R8 `false`.

> **Important Logic: The "Bait and Switch" Protection**
> The opinion id comes from the content, so opinions are **immutable regarding the target**.
>
> * If a source owner changes the link, the content changes, and the new opinion has another opinion id. The old opinions **do not** transfer to the new source.
> * **Why?** This prevents a malicious actor from gathering 100 upvotes on a valid file, then swapping the link to a virus while keeping the reputation.
> * **UI Behavior:** The UI shows the opinions of the current opinion id. If a source is updated, it starts with 0 direct opinions, so the community must verify the new link again.

## 3. SOURCE_PROOF_OPINION (Trusting the "Opiner")

Since links update frequently and lose their attached opinions, we need a persistent trust mechanism. This object represents trusting a **proof** (a user) rather than a specific source.

* **R4**: the type `source-proof-opinion`
* **R5**: the id of the proof token of the proof being trusted (32 bytes).
* **R8**: `Boolean` (Trust/Distrust).
* **R6**: `(false, (false, false))` (Unlocked).
* **R9**: empty.

> **UI Behavior:** When a trusted user (User A) posts a new `file-source` (or updates an old one), the UI can display: *"Source provided by User A (Trusted by You/Community)"*, even if that specific new source has 0 direct opinions yet.

---

# Application Behavior (Off-chain)

## 1. File Discovery (Hash-to-URL)
* **Input:** User provides a hash digest and the hash function.
* **Query:** Fetch the boxes where `R4 == file-source` AND `R5 == Hash.type ‖ Hash.value`.
* **Display:** List the links found (the `link` member of `R9`).

## 2. Calculating Trust (The Hierarchy)
To determine if a source is safe, the client evaluates two layers:

1.  **Direct Opinions (`file-source`):**
    * Group the boxes by opinion id.
    * Sum the reputation (Token amount) of positive vs. negative `R8` values.

2.  **Author Reputation (`source-proof-opinion`):**
    * Identify the owner of the source box (their Reputation Token).
    * Check if there are `source-proof-opinion` boxes targeting this owner.
    * If the owner is highly trusted, their new/updated links are flagged as "Likely Safe" by default.

## 3. Handling Updates
* **Updating a link:** The source owner spends their `file-source` box. A new box is created with the new content, so it has a new opinion id. The old box is dead.
* **Updating an Opinion:**
    * *Scenario:* Alice confirmed a link. The link stops working.
    * *Action:* Alice spends her `file-source` box. She creates a new one with the **same** R5 and R9 but `R8 = false` (negative).
    * *Result:* The score of the link is updated immediately.

---

# Typical UX Flows

1.  **Adding a Source**
    * User inputs the hash and the link.
    * App mints a `file-source` box (positive).
    * Status: "Unverified" (unless the user has high proof trust).

2.  **Verifying a Source**
    * User B downloads the file. Check the hash is correct. It works.
    * User B mints a positive `file-source` box with the same content (`confirmSource`).
    * Status: "Verified".

3.  **The "Update" Cycle**
    * The link dies.
    * Source owner updates the box to a new link.
    * Status: "Unverified" (the opinions were for the old content).
    * User B (or an automated bot/script) notices the update, checks the new link, and mints a *new* opinion for the new content.

4.  **The "Trust" Cycle**
    * User C notices that User B is an excellent moderator who always finds bad links.
    * User C mints a `source-proof-opinion` pointing to the proof token of User B.
    * Now, whenever User B votes on a file, User C sees that file highlighted as trusted.

---

## URL Parameters

The page reads these query parameters when it loads:

| Parameter | Description | Example |
|-----------|-------------|---------|
| `tab` | The tab to open: `search`, `add` or `profile` | `add` |
| `search` | The digest of a file to search (opens the `search` tab) | `a1b2c3...` (64 hex chars) |
| `algorithm` | The id of the hash function of the search (a known alias also works) | `0e5751c0...` |
| `profile` | The id of a proof token (opens the `profile` tab) | `d4e5f6...` (64 hex chars) |

The "Add Source" form has no parameters to pre-fill it.

**Example:** https://reputation-systems.github.io/source-application/?search=683626b0655a2f10f4f14deabab9a158ae9ff9a5a2fa47e472efa8ac193bfea5

Known built-in hash function ids are:
  - `SHA3-256`: `a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a`
  - `Blake2b-256`: `0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8`
  - `SHA-256`: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
  - `Keccak-256`: `c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470`


---

# Security & Privacy

* **Sanitization:** Always treat the `link` member of `R9` as untrusted user input.
* **Orphaned Opinions:** The "feature" that opinions die when a source updates is a critical security control. Do not try to "automatically migrate" votes to updated boxes in the UI, as this enables malware injection attacks.
* **Proof Privacy:** While the `file-source` data is public, users can choose to use different proof tokens for different categories of content if they wish to segregate their reputation.
