const FAMILY_ABBREVIATIONS: Readonly<Record<string, string>> = {
  fable: "F",
  opus: "O",
  sonnet: "S",
  haiku: "H",
};

// Name and symbol pairs for every element, with both spellings where two exist.
const ELEMENT_WORDS = `
  hydrogen H helium He lithium Li beryllium Be boron B carbon C nitrogen N oxygen O fluorine F neon Ne
  sodium Na magnesium Mg aluminum Al aluminium Al silicon Si phosphorus P sulfur S sulphur S chlorine Cl argon Ar potassium K calcium Ca
  scandium Sc titanium Ti vanadium V chromium Cr manganese Mn iron Fe cobalt Co nickel Ni copper Cu zinc Zn
  gallium Ga germanium Ge arsenic As selenium Se bromine Br krypton Kr rubidium Rb strontium Sr yttrium Y zirconium Zr
  niobium Nb molybdenum Mo technetium Tc ruthenium Ru rhodium Rh palladium Pd silver Ag cadmium Cd indium In tin Sn
  antimony Sb tellurium Te iodine I xenon Xe cesium Cs caesium Cs barium Ba lanthanum La cerium Ce praseodymium Pr neodymium Nd
  promethium Pm samarium Sm europium Eu gadolinium Gd terbium Tb dysprosium Dy holmium Ho erbium Er thulium Tm ytterbium Yb
  lutetium Lu hafnium Hf tantalum Ta tungsten W rhenium Re osmium Os iridium Ir platinum Pt gold Au mercury Hg
  thallium Tl lead Pb bismuth Bi polonium Po astatine At radon Rn francium Fr radium Ra actinium Ac thorium Th
  protactinium Pa uranium U neptunium Np plutonium Pu americium Am curium Cm berkelium Bk californium Cf einsteinium Es fermium Fm
  mendelevium Md nobelium No lawrencium Lr rutherfordium Rf dubnium Db seaborgium Sg bohrium Bh hassium Hs meitnerium Mt darmstadtium Ds
  roentgenium Rg copernicium Cn nihonium Nh flerovium Fl moscovium Mc livermorium Lv tennessine Ts oganesson Og
`.trim().split(/\s+/);

const ELEMENT_SYMBOLS: ReadonlyMap<string, string> = new Map(
  ELEMENT_WORDS.flatMap((word, index) => (index % 2 === 0 ? [[word, ELEMENT_WORDS[index + 1]] as const] : [])),
);

function findFamily(segments: readonly string[]): { abbreviation: string; index: number } | null {
  // Codex ids name the tier after the version ("gpt-5.6-terra"): the tier's
  // initial (A, S, T, L) leads, and the version still follows it.
  if (segments[0] === "gpt") {
    const tier = segments.slice(1).find((segment) => /^[a-z]+$/.test(segment));
    return { abbreviation: tier ? tier[0].toUpperCase() : "G", index: 0 };
  }
  // Gemini codenames are elements ("gemini-helium"): show the periodic-table symbol.
  if (segments[0] === "gemini") {
    const symbol = ELEMENT_SYMBOLS.get(segments[1]);
    return symbol ? { abbreviation: symbol, index: 1 } : null;
  }
  for (const [index, segment] of segments.entries()) {
    const abbreviation = FAMILY_ABBREVIATIONS[segment];
    if (abbreviation) return { abbreviation, index };
  }
  return null;
}

export function shortModelName(model: string | null | undefined): string | null {
  if (!model) return null;
  let stripped = model;
  while (/\[[^[\]]*\]$/.test(stripped)) {
    stripped = stripped.slice(0, stripped.lastIndexOf("["));
  }

  const segments = stripped.split(/[-/]/);
  const family = findFamily(segments);
  if (!family) return stripped;

  const versionParts: string[] = [];
  for (let index = family.index + 1; index < segments.length; index++) {
    const segment = segments[index];
    if (/^\d{8}$/.test(segment)) continue;
    if (/^\d+(\.\d+)*$/.test(segment)) {
      versionParts.push(segment);
      continue;
    }
    break;
  }

  return versionParts.length > 0 ? `${family.abbreviation}${versionParts.join(".")}` : family.abbreviation;
}
