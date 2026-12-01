// Files imported as text (see the plugin in vite.config.ts and the loader in mcp/build.mjs).
declare module '*.descriptor' {
	const content: string;
	export default content;
}
