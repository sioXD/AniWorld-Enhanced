import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
	site: "https://sioxd.github.io",
	base: "/Aniworld-AP",
	integrations: [mdx()],
	markdown: {
		shikiConfig: {
			theme: "github-dark-dimmed",
			wrap: true,
		},
	},
});
