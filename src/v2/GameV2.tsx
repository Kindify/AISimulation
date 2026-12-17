/**
 * Version 2 of the Governance Game: one crisis, one human seat, the computer
 * plays the other three. Reached only through ?v2=1. This file holds the order
 * of the screens; the rules are in src/engine/v2/ and the text is in data.
 */
import { useMemo, useState } from "react";
import { play } from "../engine/v2";
import { track } from "../analytics";
import { useT } from "../useT";
import LanguageToggle from "../LanguageToggle";
import { contentFor, newGame, STEPS } from "./session";
import type { Game, Step } from "./session";
import { fill } from "./text";
import { Briefing, Intel, Pick } from "./Setup";
import { SharedScreen, ShareScreen } from "./Sharing";
import { Commit, Predict } from "./Deciding";
import { Reveal } from "./Reveal";
import { Talk } from "./Talk";
import "./v2.css";

/** Steps a player may go back from: once sharing is confirmed there is no undo. */
const BACK: Partial<Record<Step, Step | "pick">> = { briefing: "pick", intel: "briefing", share: "intel" };

export default function GameV2({ onHome }: { onHome: () => void }) {
  const { i18n } = useT();
  const { file, s } = contentFor(i18n.language);
  const [step, setStep] = useState<Step | "pick">("pick");
  const [game, setGame] = useState<Game | null>(null);
  const scenario = file.id;

  const result = useMemo(() => (game?.choice ? play(file.model, {
    state: game.state, seed: game.seed, humanRole: game.role, humanShare: game.share, humanChoice: game.choice, predictions: game.predictions,
  }) : null), [file.model, game]);

  const start = (role: string, surprise: boolean) => {
    track("v2_start", { scenario, role, surprise });
    setGame(newGame(role));
    setStep("briefing");
  };

  const screen = () => {
    if (!game || step === "pick") return <Pick file={file} s={s} onPick={start} />;
    const props = { file, s, game };
    const role = game.role;
    switch (step) {
      case "briefing": return <Briefing {...props} onNext={() => setStep("intel")} />;
      case "intel": return <Intel {...props} onNext={() => setStep("share")} />;
      case "share": return <ShareScreen {...props} onConfirm={share => {
        track("v2_share", { scenario, role, item: share?.item ?? "none", to: share?.to ?? "none" });
        setGame({ ...game, share });
        setStep("shared");
      }} />;
      case "shared": return <SharedScreen {...props} onNext={() => setStep("predict")} />;
      case "predict": return <Predict {...props} onNext={predictions => {
        setGame({ ...game, predictions });
        setStep("commit");
      }} />;
      case "commit": return <Commit {...props} onCommit={choice => {
        const final = { ...game, choice };
        const r = play(file.model, { state: final.state, seed: final.seed, humanRole: role, humanShare: final.share, humanChoice: choice, predictions: final.predictions });
        track("v2_commit", { scenario, role, choice });
        track("v2_predictions", { scenario, role, right: r.predictionsRight, made: r.predictionsMade });
        track("v2_reveal", { scenario, role });
        setGame(final);
        setStep("reveal");
      }} />;
      case "reveal": return result && <Reveal {...props} result={result}
        onNumbers={() => track("v2_numbers", { scenario, role })} onTalk={() => setStep("talk")} />;
      case "talk": return <Talk file={file} s={s} onHome={onHome} onAgain={() => {
        track("v2_replay", { scenario, role });
        setGame(null);
        setStep("pick");
      }} />;
    }
  };

  const back = step === "pick" ? undefined : BACK[step];
  return (
    <div className="v2">
      <main key={step}>
        <header className="top">
          {step === "pick"
            ? <button type="button" className="plain" onClick={onHome}>{s.talk.back}</button>
            : <>
              {back && <button type="button" className="plain" onClick={() => setStep(back)}>{s.common.back}</button>}
              <span className="tag">{fill(s.common.step, { n: STEPS.indexOf(step) + 1, total: STEPS.length })}</span>
            </>}
          <span className="push"><LanguageToggle always={step === "pick"} /></span>
        </header>
        {screen()}
      </main>
    </div>
  );
}
