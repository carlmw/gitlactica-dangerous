type Release = { name: string; version: string };

/** A library in the build, as Vite's `build.license` option describes it. */
export type Bundled = Release & { identifier?: string; text?: string | undefined };

export type Library = Release & {
  /** The licence's short name, such as MIT. */
  identifier?: string;
  text: string;
  /** The library it was copied into, if it isn't a package of its own in the build. */
  within?: string;
};

/** What the packages don't say about themselves. Each is for one version, and needs checking for others. */
export type Additions = {
  /** Licence texts for packages published without one. */
  missingTexts: (Release & { text: string })[];
  /** Libraries copied into a package, which the build can't see. */
  embedded: (Release & { identifier: string; text: string; within: Release })[];
};

/** Everything shipped, in order of name. Throws if a licence text is missing. */
export function listLibraries(bundled: Bundled[], { missingTexts, embedded }: Additions): Library[] {
  /** Whether an addition is needed. Throws if it describes another version. */
  const checkApplies = ({ name, version }: Release) => {
    const releases = bundled.filter((library) => library.name === name);
    if (releases.length === 0) return false;
    if (releases.some((release) => release.version === version)) return true;
    throw new Error(
      `${name} is now ${releases[0]?.version}, but credits/additions.ts describes ${version}. ` +
        "Check what it says is still right, then update the version there.",
    );
  };
  const added = missingTexts.filter(checkApplies);

  const packages = bundled.map((library) => {
    const { name, version } = library;
    const addition = added.find((other) => other.name === name && other.version === version);
    const text = library.text?.trim() || addition?.text;
    if (!text) {
      throw new Error(
        `${name}@${version} has no licence text. Find it in the library's repository, ` +
          "and add it to credits/additions.ts.",
      );
    }
    return { ...library, text };
  });
  const copies = embedded
    .filter(({ within }) => checkApplies(within))
    .map(({ within, ...library }) => ({ ...library, within: within.name }));

  return [...packages, ...copies].sort((a, b) => a.name.localeCompare(b.name, "en"));
}
