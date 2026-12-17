"use client";
import { useEffect, useRef, useState } from "react";
import { useStudent } from "../_components/StudentProvider";
import { ClassContribution } from "../_components/WeeklyProgress";
import { exercises } from "../_lib/config";
import { levels, ids, makeSeries, parse, fmt } from "./ratios.mjs";
import s from "../maths.module.css";
import t from "./ratios.module.css";
const noop = () => {};
const points = (n) => (n / 10).toLocaleString("fr-FR");
export default function RatiosExercice({
  activity,
  onDirtyChange = noop,
  onSavingChange = noop,
  onBack,
  initialMode,
}) {
  const modes = ids[activity].map((id, i) => ({
    id,
    label: levels[activity][i],
    difficulty: i + 1,
  }));
  const { student, checking, recordAttempt, refresh, openPanel } = useStudent();
  const [mode, setMode] = useState(() =>
    modes.some((m) => m.id === initialMode) ? initialMode : modes[0].id,
  );
  const firstMode = useRef(mode),
    [series, setSeries] = useState(null),
    [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(""),
    [showHelp, setShowHelp] = useState(false),
    [stage, setStage] = useState(0);
  const [problemDone, setProblemDone] = useState(false),
    [feedback, setFeedback] = useState(null);
  const [score, setScore] = useState(0),
    [started, setStarted] = useState(false),
    [finished, setFinished] = useState(false);
  const [saveState, setSaveState] = useState("idle"),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState(""),
    [contribution, setContribution] = useState(null);
  const owner = useRef(undefined),
    scoreRef = useRef(0),
    hadMistake = useRef(false),
    saveLock = useRef(false),
    answerLock = useRef(false),
    nextLock = useRef(false),
    pending = useRef(null),
    input = useRef(null);
  const total = 5;
  useEffect(() => {
    setSeries(makeSeries(firstMode.current));
  }, []);
  useEffect(() => {
    onDirtyChange(started && (!finished || saveState !== "saved"));
  }, [started, finished, saveState, onDirtyChange]);
  useEffect(() => {
    nextLock.current = false;
    if (index > 0) input.current?.focus();
  }, [index]);
  function begin() {
    if (owner.current === undefined) owner.current = student?.id || null;
    setStarted(true);
  }
  function clearProblem() {
    setAnswer("");
    setShowHelp(false);
    setStage(0);
    setProblemDone(false);
    setFeedback(null);
    hadMistake.current = false;
    answerLock.current = false;
  }
  function restart(nextMode = mode) {
    if (saveLock.current) return;
    if (
      started &&
      (!finished || saveState !== "saved") &&
      !window.confirm(
        "Recommencer ? La série en cours ou non enregistrée sera perdue.",
      )
    )
      return;
    setMode(nextMode);
    setSeries(makeSeries(nextMode));
    setIndex(0);
    clearProblem();
    setScore(0);
    scoreRef.current = 0;
    setStarted(false);
    setFinished(false);
    setSaveState("idle");
    setMessage("");
    setContribution(null);
    owner.current = undefined;
    pending.current = null;
    nextLock.current = false;
  }
  function validate(value) {
    if (checking || answerLock.current) return;
    const q = series[index].steps[stage];
    if (value === null) {
      setFeedback({ text: "Écris un nombre, avec une virgule si nécessaire." });
      return;
    }
    begin();
    if (value !== q.value) {
      hadMistake.current = true;
      setFeedback({ text: "À corriger : " + q.why + ". Réessaie." });
      return;
    }
    setShowHelp(false);
    setAnswer("");
    if (stage + 1 < series[index].steps.length) {
      setStage(stage + 1);
      setFeedback({ good: true, text: "Bien joué ! " + q.why });
      input.current?.focus();
      return;
    }
    answerLock.current = true;
    setProblemDone(true);
    if (!hadMistake.current) {
      scoreRef.current++;
      setScore(scoreRef.current);
    }
    setFeedback({ good: true, text: "Bravo ! " + q.why });
  }
  async function save() {
    if (saveLock.current || saveState === "saved") return;
    if (!owner.current) {
      setSaveState("guest");
      setMessage(
        "Série terminée sans connexion. Connecte-toi avant de commencer la prochaine série pour l'enregistrer.",
      );
      return;
    }
    if (student?.id !== owner.current) {
      setSaveState("error");
      setMessage(
        "Reconnecte-toi avec le compte qui a commencé cette série, puis réessaie.",
      );
      return;
    }
    const exerciceId = exercises[activity]?.exerciceIds?.[mode];
    if (!/^[a-f0-9]{24}$/i.test(exerciceId || "")) {
      setSaveState("unconfigured");
      setMessage(
        "L'enregistrement de cette activité n'est pas encore activé. Tu peux continuer à t'entraîner.",
      );
      return;
    }
    saveLock.current = true;
    setSaving(true);
    onSavingChange(true);
    setSaveState("saving");
    setMessage("Enregistrement…");
    try {
      // Le même identifiant est conservé après une erreur réseau pour éviter
      // de compter deux fois une série déjà enregistrée par le serveur.
      if (!pending.current)
        pending.current = {
          exerciceId,
          score: scoreRef.current,
          maxScore: total,
          submissionId: crypto.randomUUID(),
        };
      const result = await recordAttempt(pending.current);
      const reward = result?.reward;
      setContribution(
        !result?.replayed ? reward?.weeklyContribution || null : null,
      );
      let confirmation = "Ta série est enregistrée !";
      if (reward) {
        if (result.replayed)
          confirmation = `Cette série était déjà enregistrée : aucun point ajouté une seconde fois. Total : ${points(reward.totalTenths)} points.`;
        else {
          confirmation =
            reward.creditedTenths > 0
              ? `+${points(reward.creditedTenths)} point${reward.creditedTenths > 10 ? "s" : ""} ! Ta série est enregistrée. `
              : "Ta série est enregistrée. ";
          confirmation +=
            reward.remainingTenths === 0
              ? "Tu as gagné ton point du jour sur ce thème ! Tu peux continuer à t'entraîner ou essayer un autre thème."
              : `Il te reste ${points(reward.remainingTenths)} point à gagner sur ce thème aujourd'hui.`;
          confirmation += ` Total personnel : ${points(reward.totalTenths)} points.`;
        }
      }
      setSaveState("saved");
      setMessage(confirmation);
      try {
        await refresh();
      } catch {
        setMessage(
          confirmation + " Le tableau de bord sera actualisé plus tard.",
        );
      }
    } catch (error) {
      setSaveState("error");
      setMessage(`Enregistrement non confirmé. ${error.message}`);
    } finally {
      saveLock.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  }

  function next() {
    if (!problemDone || nextLock.current || saveLock.current) return;
    nextLock.current = true;
    if (index + 1 === total) {
      setFinished(true);
      void save();
      return;
    }
    clearProblem();
    setIndex((v) => v + 1);
  }
  if (!series) return <p role="status">Préparation de la série…</p>;
  const p = series[index],
    q = p.steps[stage],
    selected = modes.find((m) => m.id === mode),
    completed = finished ? total : index + (problemDone ? 1 : 0);
  return (
    <>
      <nav className={s.tabs} aria-label="Exercices de calcul">
        {modes.map((m) => (
          <button
            type="button"
            key={m.id}
            disabled={saving}
            className={`${s.tab} ${mode === m.id ? s.active : ""}`}
            aria-pressed={mode === m.id}
            onClick={() => m.id !== mode && restart(m.id)}
          >
            {m.label} · niveau {m.difficulty}
          </button>
        ))}
      </nav>
      <div className={s.bar}>
        <b>{finished ? "Série terminée" : `Calcul ${index + 1} / ${total}`}</b>
        <progress
          className={s.progress}
          value={completed}
          max={total}
          aria-label="Avancement de la série"
        />
        <span className={s.score}>
          {score} / {completed}
        </span>
      </div>
      {finished ? (
        <section className={s.card}>
          <h2>
            Série terminée : {score}/{total}
          </h2>
          <p>
            {score === total
              ? "Bravo, tu as réussi les cinq calculs sans erreur !"
              : "Tu as terminé la série. Chaque entraînement t’aide à progresser !"}
          </p>
          <p role="status">{message}</p>
          <ClassContribution contribution={contribution} />
          <div className={s.actions}>
            {saveState === "error" && (
              <button className={s.primary} disabled={saving} onClick={save}>
                Réessayer l’enregistrement
              </button>
            )}
            <button
              className={s.primary}
              disabled={saving}
              onClick={() => restart()}
            >
              Nouvelle série
            </button>
            <button
              className={s.secondary}
              disabled={saving}
              onClick={openPanel}
            >
              Voir ma progression
            </button>
            {onBack && (
              <button
                className={s.secondary}
                disabled={saving}
                onClick={onBack}
              >
                Retour aux activités
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className={s.card} aria-label="Exercice de calcul">
          <div className={t.badge}>
            Niveau {selected.difficulty} · {selected.label}
          </div>
          <h2>{p.title}</h2>
          <p>{p.intro}</p>
          {p.table && (
            <div className={t.wrap}>
              <table className={t.grid}>
                <tbody>
                  {p.table.map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => {
                        if (!j)
                          return (
                            <th key={j} scope="row">
                              {v}
                            </th>
                          );
                        if (!i && v != null)
                          return (
                            <th key={j} scope="col">
                              {v}
                            </th>
                          );
                        const k = p.steps.findIndex(
                          (a) => a.cell?.[0] === i && a.cell[1] === j,
                        );
                        return (
                          <td
                            key={j}
                            className={
                              k === stage && !problemDone ? t.active : undefined
                            }
                          >
                            {v != null
                              ? fmt(v)
                              : k < stage || problemDone
                                ? fmt(p.steps[k].value)
                                : k === stage
                                  ? "?"
                                  : "…"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(mode === "factor" || mode === "mixed") && (stage > 0 || problemDone) && (
            <p>
              De haut en bas : <b>× {fmt(p.steps[0].value)}</b>
            </p>
          )}
          {!problemDone && (
            <>
              {p.steps.length > 1 && (
                <p className={s.muted}>
                  Étape {stage + 1} sur {p.steps.length}
                </p>
              )}
              {typeof q.value === "boolean" ? (
                <fieldset className={t.choice}>
                  <legend>{q.label}</legend>
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      disabled={checking}
                      className={s.secondary}
                      onClick={() => validate(v)}
                    >
                      {v ? "Oui" : "Non"}
                    </button>
                  ))}
                </fieldset>
              ) : (
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    validate(parse(answer));
                  }}
                >
                  <label htmlFor="ratio-input">
                    <strong>{q.label}</strong>
                  </label>
                  <div className={t.entry}>
                    <input
                      id="ratio-input"
                      ref={input}
                      inputMode="decimal"
                      autoComplete="off"
                      disabled={checking}
                      value={answer}
                      maxLength={11}
                      onChange={(ev) => {
                        begin();
                        setAnswer(ev.target.value);
                      }}
                    />
                    {q.unit}
                    <button className={s.primary} disabled={checking}>
                      Valider
                    </button>
                  </div>
                </form>
              )}
              <button
                className={s.secondary}
                aria-expanded={showHelp}
                onClick={() => setShowHelp(!showHelp)}
              >
                {showHelp ? "Masquer l’aide" : "Une aide ?"}
              </button>
              {showHelp && <p>{q.hint}</p>}
            </>
          )}
          {feedback && (
            <p role="status" className={feedback.good ? t.good : t.warning}>
              {feedback.text}
            </p>
          )}
          {problemDone && (
            <button className={s.primary} onClick={next}>
              {index === total - 1 ? "Voir mon résultat" : "Calcul suivant →"}
            </button>
          )}
        </section>
      )}
    </>
  );
}
