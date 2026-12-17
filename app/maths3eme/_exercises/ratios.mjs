export const levels = {
  percentages: ["Calculer un pourcentage", "Trouver un effectif"],
  proportionality: [
    "Reconnaître la proportionnalité",
    "Passer par 1",
    "Utiliser le coefficient",
    "Compléter dans les deux sens",
  ],
};
export const ids = {
  percentages: ["rate", "count"],
  proportionality: ["compare", "unit", "factor", "mixed"],
};
export const fmt = (n) => String(n).replace(".", ",");
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (a) => shuffle(a)[0];
const step = (label, value, hint, why, unit = "", cell = null) => ({
  label,
  value,
  hint,
  why,
  unit,
  cell,
});
export function makeSeries(mode) {
  const rates = shuffle([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]);
  const patterns = shuffle([true, false, true, false, Math.random() < 0.5]);
  const contexts = shuffle([
    ["billes", "bleues"],
    ["pièces", "jaunes"],
    ["cartes", "rouges"],
    ["perles", "vertes"],
    ["balles", "blanches"],
  ]);
  return shuffle([20, 40, 60, 80, 120]).map((total, i) => {
    const r = rates[i],
      n = (total * r) / 100,
      [obj, color] = contexts[i];
    if (mode === "rate")
      return {
        title: "Quel est le pourcentage de " + obj + " " + color + " ?",
        intro: "Sur " + total + " " + obj + ", " + n + " sont " + color + ".",
        steps: [
          step(
            "Pourcentage",
            r,
            "Divise la partie par le total, puis multiplie par 100.",
            n + " ÷ " + total + " × 100 = " + r + " %",
            "%",
          ),
        ],
      };
    if (mode === "count")
      return {
        title: "Combien de " + obj + " sont " + color + " ?",
        intro:
          "Il y a " + total + " " + obj + ". " + r + " % sont " + color + ".",
        steps: [
          step(
            "Effectif",
            n,
            "Multiplie le total par le pourcentage, puis divise par 100.",
            total + " × " + r + " ÷ 100 = " + n,
            obj,
          ),
        ],
      };
    if (mode === "compare") {
      const totals = shuffle([20, 40, 60, 80, 120]).slice(0, 3);
      const rates3 = [r, r, r];
      if (!patterns[i]) rates3[pick([0, 1, 2])] = rates[i + 1];
      const parts = totals.map((v, j) => (v * rates3[j]) / 100);
      return {
        title: "Les trois boîtes",
        intro:
          "Calcule la part de " + obj + " " + color + " dans chaque boîte.",
        table: [
          ["Boîte", "A", "B", "C"],
          ["Total", ...totals],
          ["Dont " + color, ...parts],
          ["Part en %", null, null, null],
        ],
        steps: [
          ...totals.map((v, j) =>
            step(
              "Boîte " + "ABC"[j],
              rates3[j],
              "Partie ÷ total × 100",
              parts[j] + " ÷ " + v + " × 100 = " + rates3[j] + " %",
              "%",
              [3, j + 1],
            ),
          ),
          step(
            "Le nombre de " +
              obj +
              " " +
              color +
              " est-il proportionnel au nombre total de " +
              obj +
              " ?",
            patterns[i],
            "Compare les trois pourcentages.",
            patterns[i]
              ? "Oui, les trois pourcentages sont égaux."
              : "Non, les pourcentages ne sont pas tous égaux.",
          ),
        ],
      };
    }
    const unit = mode === "unit",
      k = pick(i < 3 ? [2, 3, 4, 5, 6] : [1.5, 2.5, 3.5]);
    const [a, b, d] = shuffle([2, 4, 6, 8, 10, 12]).slice(0, 3);
    const [thing, measure, symbol] = [
      ["Cahiers", "Prix", "€"],
      ["Sacs", "Masse", "kg"],
      ["Billets", "Prix", "€"],
      ["Bidons", "Volume", "L"],
      ["Rubans", "Longueur", "m"],
    ][i];
    const label = measure + " (" + symbol + ")";
    const calc = (v, col) =>
      step(
        measure + " pour " + v + " " + thing.toLowerCase(),
        v * k,
        "Multiplie " + v + " par la valeur pour 1.",
        v + " × " + fmt(k) + " = " + fmt(v * k) + " " + symbol,
        symbol,
        [1, col],
      );
    if (mode === "mixed") {
      const firstTop = patterns[i];
      const missingTop = firstTop ? b : d;
      const inverse = step(
        "Nombre de " + thing.toLowerCase() + " pour " + fmt(missingTop * k) + " " + symbol,
        missingTop,
        "Pour remonter, divise la valeur du bas par le coefficient.",
        fmt(missingTop * k) + " ÷ " + fmt(k) + " = " + missingTop,
        thing.toLowerCase(),
        [0, firstTop ? 2 : 3],
      );
      return {
        title: "Complète dans les deux sens",
        intro: "Trouve le coefficient avec la première colonne de nombres. Complète ensuite les deux cases manquantes.",
        table: [
          [thing, a, firstTop ? null : b, firstTop ? d : null],
          [label, a * k, firstTop ? b * k : null, firstTop ? null : d * k],
        ],
        steps: [
          step("Coefficient de haut en bas", k,
            "Divise la valeur du bas par celle du haut dans la colonne complète.",
            fmt(a * k) + " ÷ " + a + " = " + fmt(k)),
          ...(firstTop ? [inverse, calc(d, 3)] : [calc(b, 2), inverse]),
        ],
      };
    }
    return {
      title: unit ? "Combien pour un seul ?" : "Quel coefficient utiliser ?",
      intro: "Ce tableau est proportionnel. Complète les cases dans l’ordre.",
      table: [
        [thing, a, unit ? 1 : b, unit ? b : d],
        [label, a * k, null, null],
      ],
      steps: [
        step(
          unit
            ? measure + " pour 1 " + thing.slice(0, -1).toLowerCase()
            : "Coefficient de la première ligne vers la seconde",
          k,
          "Divise la valeur du bas par celle du haut dans la colonne complète.",
          fmt(a * k) + " ÷ " + a + " = " + fmt(k),
          unit ? symbol : "",
          unit ? [1, 2] : null,
        ),
        ...(unit ? [calc(b, 3)] : [calc(b, 2), calc(d, 3)]),
      ],
    };
  });
}
export function parse(s) {
  const t = String(s).trim().replace(",", ".");
  return /^\d{1,6}(\.\d{1,4})?$/.test(t) ? Number(t) : null;
}
