/** Predict the other three, then commit to your own choice. */
import { useState } from "react";
import { viewFor } from "../engine/v2";
import type { Game, ScreenProps } from "./session";
import { Button, Heading, RadioChip, Seat, roleColour } from "./ui";

export function Predict({ file, s, game, onNext }: ScreenProps & { onNext: (predictions: Game["predictions"]) => void }) {
  const [predictions, setPredictions] = useState<Game["predictions"]>({});
  const { model, text } = file;
  const others = model.roles.filter(r => r.id !== game.role);
  const done = others.every(r => predictions[r.id]);
  return (
    <>
      <Seat role={game.role} name={text.roles[game.role].name} />
      <Heading>{s.predict.heading}</Heading>
      <p>{s.predict.intro}</p>
      <div className="grid three">
        {others.map(role => (
          <fieldset key={role.id} className="card role" style={roleColour(role.id)}>
            <legend>{text.roles[role.id].predict}</legend>
            <div className="chips">
              {role.options.map(o => (
                <RadioChip key={o.id} name={`predict-${role.id}`} label={text.options[o.id].label} role={role.id}
                  checked={predictions[role.id] === o.id}
                  onPick={() => setPredictions(p => ({ ...p, [role.id]: o.id }))} />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Button kind="primary" disabled={!done} onClick={() => onNext(predictions)}>{s.predict.next}</Button>
      <Button kind="link" onClick={() => onNext(predictions)}>{s.predict.skip}</Button>
    </>
  );
}

export function Commit({ file, s, game, onCommit }: ScreenProps & { onCommit: (choice: string) => void }) {
  const [choice, setChoice] = useState<string | null>(null);
  const seat = viewFor(file, { state: game.state, seed: game.seed, humanRole: game.role, humanShare: game.share }, game.role, "shared");
  return (
    <>
      <Seat role={game.role} name={seat.me.name} />
      <Heading>{s.commit.heading}</Heading>
      <p id="commit-intro">{s.commit.intro}</p>
      <div className="grid three" role="radiogroup" aria-labelledby="commit-intro">
        {seat.options.map(o => (
          <label key={o.id} className={`card role pick${choice === o.id ? " on" : ""}`} style={roleColour(game.role)}>
            <input type="radio" className="sr" name="commit" checked={choice === o.id} onChange={() => setChoice(o.id)}
              aria-labelledby={`label-${o.id}`} aria-describedby={`detail-${o.id} tension-${o.id}`} />
            <span className="title" id={`label-${o.id}`}>{o.label}</span>
            <span className="line" id={`detail-${o.id}`}>{o.detail}</span>
            <span className="line" id={`tension-${o.id}`}>{o.tension}</span>
          </label>
        ))}
      </div>
      <Button kind="primary" disabled={!choice} onClick={() => choice && onCommit(choice)}>{s.commit.confirm}</Button>
    </>
  );
}
