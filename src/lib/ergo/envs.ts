import { browser } from '$app/environment';

export const network_id: "mainnet" | "testnet" = "mainnet";

const default_explorer_uri = (network_id == "mainnet") ? "https://api.ergoplatform.com" : "https://api-testnet.ergoplatform.com";
const default_web_tx = (network_id == "mainnet") ? "https://sigmaspace.io/en/transaction/" : "https://testnet.ergoplatform.com/transactions/";
const default_web_addr = (network_id == "mainnet") ? "https://sigmaspace.io/en/address/" : "https://testnet.ergoplatform.com/addresses/";
const default_web_tkn = (network_id == "mainnet") ? "https://sigmaspace.io/en/token/" : "https://testnet.ergoplatform.com/tokens/";

export const explorer_uri = default_explorer_uri;
export const web_explorer_uri_tx = default_web_tx;
export const web_explorer_uri_addr = default_web_addr;
export const web_explorer_uri_tkn = default_web_tkn;

// The ids of the types are the digests of their formals (see ./types.ts and ../descriptors).
export {
    PROFILE_TYPE_ID,
    FILE_SOURCE_TYPE_ID,
    INVALID_FILE_SOURCE_TYPE_ID,
    UNAVAILABLE_SOURCE_TYPE_ID,
    PROFILE_OPINION_TYPE_ID
} from './types';
export const PROFILE_TOTAL_SUPPLY = 99999999;

// Template hash of the ErgoTree of the reputation proof contract. It comes from the library, which
// compiles the script of the protocol descriptor: do not copy it here.
export { ergo_tree_hash as ERGO_TREE_HASH } from 'reputation-system';
