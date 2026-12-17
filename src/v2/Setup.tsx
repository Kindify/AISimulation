/** Before any decision: pick a role, the public briefing, your private intelligence. */
import { viewFor } from "../engine/v2";
import type { ScenarioFile } from "../engine/v2";
import type { ScreenProps } from "./session";
import type { Strings } from "./text";
import { Button, Heading, ItemCard, Seat, roleColour } from "./ui";

export function Pick({ file, s, onPick }: { file: ScenarioFile; s: Strings; onPick: (role: string, surprise: boolean) => void }) {
  const roles = file.model.roles.map(r => r.id);
  return (
    <>
      <div className="eyebrow">{s.entry.title} · {s.entry.time}</div>
      <Heading>{s.pick.heading}</Heading>
      <p>{s.pick.intro}</p>
      <div className="grid">
        {roles.map(id => (
          <div key={id} className="card role" style={roleColour(id)}>
            <h2 className="who" id={`pick-${id}`}>{file.text.roles[id].name}</h2>
            <p>{file.text.roles[id].brief}</p>
            <div className="chips">
              <button type="button" className="chip" aria-describedby={`pick-${id}`} onClick={() => onPick(id, false)}>{s.pick.choose}</button>
            </div>
          </div>
        ))}
      </div>
      <Button kind="quiet" onClick={() => onPick(roles[Math.floor(Math.random() * roles.length)], true)}>{s.pick.surprise}</Button>
    </>
  );
}

export function Briefing({ file, s, onNext }: ScreenProps & { onNext: () => void }) {
  const { text } = file;
  return (
    <>
      <div className="eyebrow">{file.icon} {text.category}</div>
      <Heading>{text.title}</Heading>
      <span className="note">{s.briefing.heading}. {s.briefing.everyone}</span>
      <p>{text.briefing}</p>
      <div className="callout"><b>{s.briefing.stakes}</b>{text.stakes}</div>
      <Button kind="primary" onClick={onNext}>{s.briefing.next}</Button>
    </>
  );
}

export function Intel({ file, s, game, onNext }: ScreenProps & { onNext: () => void }) {
  const seat = viewFor(file, { state: game.state, seed: game.seed, humanRole: game.role, humanShare: null }, game.role, "intel");
  return (
    <>
      <Seat role={game.role} name={seat.me.name} line={seat.me.brief} />
      <Heading>{s.intel.heading}</Heading>
      <span className="note">{s.intel.only}</span>
      <div className="grid three">
        {seat.items.map(i => <ItemCard key={i.id} role={game.role} text={i.text} />)}
      </div>
      <h2>{s.intel.others}</h2>
      <div className="grid three">
        {seat.locked.map(l => (
          <div key={l.role} className="card role locked" style={roleColour(l.role)}>
            <h3 className="who">{l.name} <span className="tag">· {s.intel.locked}</span></h3>
            <p>{l.knows}</p>
          </div>
        ))}
      </div>
      <Button kind="primary" onClick={onNext}>{s.intel.next}</Button>
    </>
  );
}
