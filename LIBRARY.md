# Source Application Library

A decentralized File Discovery and Verification library built on Ergo blockchain. This library provides both Svelte components and TypeScript functions for building file source applications with reputation-based trust mechanisms.

## Installation

```bash
npm install source-application
```

## Features

- **Decentralized File Discovery**: Find and share download sources for files by hash
- **Reputation System**: Trust-based verification using Ergo blockchain reputation proofs
- **Opinion Mechanisms**: Confirm, dispute, or mark sources as unavailable
- **Profile Management**: Create and manage user reputation profiles
- **Island Components**: Three ready-to-use Svelte components that work standalone
- **TypeScript SDK**: Full API for custom integrations

---

## Svelte Components

### ProfileCard

Profile creation and basic information display.

**Props:**
- `profile: ReputationProof | null` - Current user's profile
- `explorerUri: string` - Ergo Explorer API endpoint
- `source_explorer_url: string` - Base URL for the source explorer (used for deep links)
- `onProfileCreated?: (txId: string) => void` - Callback when profile is created

**Usage:**
```svelte
<script>
  import { ProfileCard } from 'source-application';
  
  let profile = null;
  let explorerUri = "https://api.ergoplatform.com";
  let source_explorer_url = "https://source-explorer.io";
</script>

<ProfileCard 
  {profile}
  {explorerUri}
  {source_explorer_url}
  onProfileCreated={(tx) => console.log('Profile created:', tx)}
/>
```

---

### FileSourceCreation

Form for adding new file sources to the network. It supports two modes: a "free" mode where the user provides the hash, and a "fixed" mode where the hash is pre-defined and the component validates the provided URL.

**Props:**
- `profile: ReputationProof | null` - Current user's profile (required to enable adding).
- `explorerUri: string` - Ergo Explorer API endpoint.
- `source_explorer_url: string` - Base URL for the source explorer (used for deep links).
- `fixed_hash_id?: string` - Optional. Fixed file hash. When provided, the component enters fixed mode and the user cannot edit the anchor hash.
- `hash?: Writable<string>` - Optional. A Svelte writable store for the file hash.
- `fixedHashFunctionId?: string` - Optional. Hash algorithm ID for the fixed anchor hash. Use the canonical `HASH("")` value. In fixed mode the default is Blake2b-256: `0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8`.
- `title?: string` - Optional. Custom title for the component (default: "Add New File Source").
- `onSourceAdded?: (txId: string) => void` - Callback when source is added.

**Behavior:**
- **Always Visible**: The current hash is always displayed at the top of the component.
- **Fixed Hash Mode** (when `fixed_hash_id` is provided, or when the `hash` store has a value):
    - Manual hash input and file upload fields are hidden.
    - `fixed_hash_id` takes precedence over the `hash` store if both are provided.
    - The anchor hash function comes from `fixedHashFunctionId` instead of the form UI.
    - The "Compute hash from URL" button is hidden.
    - When clicking "Add Source", the component automatically downloads the file from the URL, calculates its hash, and verifies it matches the fixed hash before proceeding.
    - If the source-entry hash function id is omitted, the component stores the same canonical algorithm id used by the fixed anchor hash.
    - Source-entry metadata such as content hash and formats remain optional.
- **Free Mode** (when `hash` store is empty or undefined):
    - User can provide the hash manually.
    - User can upload a local file to calculate its hash.
    - User can provide a URL and click the download icon to calculate the hash from the remote file.

**Usage:**
```svelte
<script>
  import { FileSourceCreation } from 'source-application';
  import { writable } from 'svelte/store';
  
  let profile = { ... }; // Load from fetchProfile
  let explorerUri = "https://api.ergoplatform.com";
  let source_explorer_url = "https://source-explorer.io";
  
  // Fixed mode
  let fileHashStore = writable("abc123..."); 
  
  // Free mode
  // let fileHashStore = writable("");
</script>

<FileSourceCreation 
  {profile}
  {explorerUri}
  {source_explorer_url}
  fixed_hash_id="abc123..."
  hash={fileHashStore}
  fixedHashFunctionId="0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8"
  title="Add Download Link"
  onSourceAdded={(tx) => console.log('Source added:', tx)}
/>
```

---

### FileCard

Complete file source display for a specific file hash, including tabs for sources, profile views, and timeline.

**Props:**
- `fileHash: string` - The Blake2b256 hash of the file to display (required)
- `profile: ReputationProof | null` - The current user's profile (optional, for enabling actions)
- `sources: FileSource[]` - List of sources for this hash
- `invalidFileSources: CachedData<FileSourceDispute[]>` - Map of disputes (negative `file-source` opinions)
- `unavailableSources: CachedData<UnavailableSource[]>` - Map of unavailabilities
- `isLoading: boolean` - Loading state
- `explorerUri: string` - Ergo Explorer API endpoint
- `source_explorer_url: string` - Base URL for the source explorer (used for deep links)
- `webExplorerUriTkn: string` - Web explorer token link template
- `class?: string` - CSS class for the container (optional)

**Usage:**
```svelte
<script>
  import { FileCard } from 'source-application';
  
  let fileHash = "abc123...";
  let profile = null;
  let explorerUri = "https://api.ergoplatform.com";
  let source_explorer_url = "https://source-explorer.io";
  let webExplorerUriTkn = "https://sigmaspace.io/en/token/";
</script>

<FileCard 
  {fileHash}
  {profile}
  {explorerUri}
  {source_explorer_url}
  {webExplorerUriTkn}
  sources={[]}
  invalidFileSources={{}}
  unavailableSources={{}}
  isLoading={false}
/>
```

---

### FileSourceCard

Display a single file source with voting and editing actions.

**Props:**
- `source: FileSource` - The file source to display
- `profile: ReputationProof | null` - The current user's profile
- `invalidations: FileSourceDispute[]` - List of disputes (negative `file-source` opinions) for this source
- `unavailabilities: UnavailableSource[]` - List of unavailabilities for this source
- `explorerUri: string` - Ergo Explorer API endpoint
- `source_explorer_url: string` - Base URL for the source explorer (used for deep links)
- `webExplorerUriTx: string` - Web explorer transaction link template
- `webExplorerUriTkn: string` - Web explorer token link template

**Usage:**
```svelte
<script>
  import { FileSourceCard } from 'source-application';
  
  let source = { ... };
  let profile = null;
  let explorerUri = "https://api.ergoplatform.com";
  let source_explorer_url = "https://source-explorer.io";
  let webExplorerUriTx = "https://sigmaspace.io/en/tx/";
  let webExplorerUriTkn = "https://sigmaspace.io/en/token/";
</script>

<FileSourceCard 
  {source}
  {profile}
  {explorerUri}
  {source_explorer_url}
  {webExplorerUriTx}
  {webExplorerUriTkn}
  invalidations={[]}
  unavailabilities={[]}
/>
```

---

## TypeScript SDK

### Profile Functions

#### createProfileBox
Create a new reputation proof for the user (the type `proof-description`).

```typescript
import { createProfileBox } from 'source-application';

const txId = await createProfileBox(explorerUri);
// Returns: string (transaction ID)
```

---

### Source Fetch Functions

#### fetchFileSourcesByHash
Fetch all FILE_SOURCE boxes for a specific file hash.

```typescript
import { fetchFileSourcesByHash } from 'source-application';

const sources = await fetchFileSourcesByHash("abc123...", explorerUri);
// Returns: FileSource[]
```

#### fetchFileSourcesByProfile
Fetch all file sources created by a specific profile.

```typescript
import { fetchFileSourcesByProfile } from 'source-application';

const sources = await fetchFileSourcesByProfile(profileTokenId, limit, explorerUri);
// Returns: FileSource[]
```

#### Other Fetch Functions
- `fetchFileSourceDisputes(fileHash, explorerUri, hashFunctionId?)` - Get the negative `file-source` opinions of a file
- `fetchUnavailableSources(sourceUrl, explorerUri)` - Get unavailability reports for a URL
- `fetchProfileOpinions(profileTokenId, explorerUri)` - Get trust/distrust opinions for a profile
- `fetchFileSourceDisputesByProfile(profileTokenId, limit, explorerUri)` - Get disputes by proof
- `fetchUnavailableSourcesByProfile(profileTokenId, limit, explorerUri)` - Get unavailabilities by profile
- `fetchProfileOpinionsByAuthor(authorTokenId, explorerUri)` - Get opinions given by a profile
- `searchByHash(fileHash, explorerUri)` - Load file sources, disputes, and unavailabilities
- `loadProfileData(profileTokenId, explorerUri)` - Load all data related to a profile

---

### Source Store Functions (Actions)

#### addFileSource
Add a new file source (a positive `file-source` opinion). The object is the id of the file, and the content is the canonical JSON with `file`, `link` and `manifest`.

```typescript
import { addFileSource } from 'source-application';

const txId = await addFileSource(
  "abc123...", // Hash.value of the file, in base 16
  "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8", // Hash.type: the id of the hash function
  { link: "https://example.com/file.zip", manifest: false }, // SourceEntry
  profile, // ReputationProof
  explorerUri
);
```

#### publishFileSource
Publish a source of bytes that the caller has. It makes the `file-source` of the blake2b-256 digest of the bytes. The caller first puts the bytes at the link.

```typescript
import { publishFileSource } from 'source-application';

const txId = await publishFileSource(bytes, "https://example.com/file.zip", profile, explorerUri);
```

#### confirmSource
Confirm an existing file source (a positive `file-source` opinion with the same content).

```typescript
import { confirmSource } from 'source-application';

const txId = await confirmSource(
  "abc123...", // Hash.value of the file
  "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8", // Hash.type
  { link: "https://example.com/file.zip", manifest: false },
  profile, // ReputationProof
  currentSources, // FileSource[]
  explorerUri
);
```

#### disputeFileSource
Say that a place does not give the file (a negative `file-source` opinion with the same content).

```typescript
import { disputeFileSource } from 'source-application';

const txId = await disputeFileSource(source, profile, explorerUri); // source: FileSource
```

#### markUnavailableSource
Mark a link as no longer available.

```typescript
import { markUnavailableSource } from 'source-application';

const txId = await markUnavailableSource(sourceUrl, profile, explorerUri);
```

#### updateFileSource
Update an existing file source with a new link. The content changes, so the new box has another opinion id.

```typescript
import { updateFileSource } from 'source-application';

const txId = await updateFileSource(
  oldBoxId,
  { link: newLink, manifest: false },
  profile,
  explorerUri
);
```

#### trustProfile
Express trust or distrust for a profile.

```typescript
import { trustProfile } from 'source-application';

const txId = await trustProfile(profileTokenId, isTrusted, profile, explorerUri);
```

---

### Helper Functions

#### groupByDownloadSource
Group file sources by their download URL.

```typescript
import { groupByDownloadSource } from 'source-application';

const groups = groupByDownloadSource(
  sources,
  invalidationsMap,
  unavailabilitiesMap
);
// Returns: DownloadSourceGroup[]
```

#### groupByProfile
Group file sources by the profile that submitted them.

```typescript
import { groupByProfile } from 'source-application';

const groups = groupByProfile(sources);
// Returns: ProfileSourceGroup[]
```

#### calculateProfileTrust
Calculate trust score for a profile based on opinions.

```typescript
import { calculateProfileTrust } from 'source-application';

const trustScore = calculateProfileTrust(profileTokenId, opinions);
// Returns: number
```

#### aggregateSourceScore
Aggregate all opinion data for a file source.

```typescript
import { aggregateSourceScore } from 'source-application';

const scoreData = aggregateSourceScore(
  source,
  allSources,
  invalidations,
  unavailabilities,
  profileOpinions
);
// Returns: FileSourceWithScore
```

---

## TypeScript Types

### Core Interfaces

```typescript
import type {
  FileSource,
  FileSourceDispute,
  UnavailableSource,
  ProfileOpinion,
  ReputationProof,
  RPBox,
  CachedData,
  SearchResult,
  ProfileData
} from 'source-application';
```

---

## Environment Constants

```typescript
import {
  PROOF_DESCRIPTION_TYPE_ID,
  FILE_SOURCE_TYPE_ID,
  UNAVAILABLE_SOURCE_TYPE_ID,
  SOURCE_PROOF_OPINION_TYPE_ID,
  PROOF_TOTAL_SUPPLY
} from 'source-application';
```

Each `*_TYPE_ID` is the digest of the formal of an opinion type (the R4 of its boxes). The descriptors are in `src/lib/descriptors/`. `SOURCE_TYPES` and `sourceTypes()` give the types as `OpinionType` objects (`sourceTypes()` also has the types of the `sigma-reputation-system` library).

## Content by digest

```typescript
import { createFileSourceContentStore } from 'source-application';

// A ContentStore for the mode `id` of sigma-reputation-system: it finds the content with the `file-source` boxes.
const store = createFileSourceContentStore({ explorerUri });
const content = await store.resolve(digest); // Uint8Array | null (only bytes whose blake2b-256 digest is `digest`)
const other = await store.getByDigest(hashType, digest); // the same, for the hash function with the id `hashType`
await store.publish(bytes, digest);          // checks that the content is available; it makes no box
```

---

## Notes

- All blockchain interactions require an Ergo wallet connection.
- The library does not include internal stores; state management should be handled by the consuming application.
- Components are self-contained and receive data via props.
- All URLs are sanitized for security.

## License

MIT
