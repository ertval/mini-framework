import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Framework Compliance Guardrails", () => {
	it("should have zero runtime dependencies (RQ12, AQ1)", async () => {
		const pkgPath = join(process.cwd(), "package.json");
		const pkgContent = await readFile(pkgPath, "utf-8");
		const pkg = JSON.parse(pkgContent);

		const dependencies = pkg.dependencies || {};
		const depCount = Object.keys(dependencies).length;

		expect(depCount).toBe(0);
	});

	it("should not use prohibited frameworks (RQ12, AQ1)", async () => {
		const pkgPath = join(process.cwd(), "package.json");
		const pkgContent = await readFile(pkgPath, "utf-8");
		const pkg = JSON.parse(pkgContent);

		const prohibited = [
			"react",
			"vue",
			"@vue",
			"svelte",
			"angular",
			"@angular",
			"lit",
			"preact",
			"solid-js",
			"jquery",
		];

		const allDeps = [
			...Object.keys(pkg.dependencies || {}),
			...Object.keys(pkg.devDependencies || {}),
		];

		const found = allDeps.filter((dep) =>
			prohibited.some((p) => dep.toLowerCase().includes(p)),
		);

		expect(found).toEqual([]);
	});
});
