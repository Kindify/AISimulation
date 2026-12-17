/** Share one item with one role, or nothing. Then see what was shared with you. */
import { useState } from "react";
import { viewFor } from "../engine/v2";
import type { Game, ScreenProps } from "./session";
import { fill } from "./text";
import { Button, Heading, ItemCard, RadioChip, Seat, roleColour } from "./ui";

export function ShareScreen({ file, s, game, onConfirm }: ScreenProps & { onConfirm: (share: Game["share"]) => void }) {
  // undefined: nothing picked yet. null: "share nothing" picked.
  const [share, setShare] = useState<Game["share"] | undefined>(undefined);
  const seat = viewFor(file, { state: game.state, seed: game.seed, humanRole: game.role, humanShare: null }, game.role, "intel");
  return (
    <>
      <Seat role={game.role} name={seat.me.name} />
      <Heading>{s.share.heading}</Heading>
      <p>{s.share.intro}</p>
      <div className="grid three">
        {seat.items.map(item => (
          <fieldset key={item.id} className={`card role${share?.item === item.id ? " on" : ""}`} style={roleColour(game.role)}>
            <legend className="sr">{item.text}</legend>
            <p className="body" aria-hidden="true">{item.text}</p>
            <p className="small" id={`cost-${item.id}`}><b>{s.share.cost}</b><br />{item.cost}</p>
            <p className="small" aria-hidden="true">{s.share.with}</p>
            <div className="chips">
              {seat.locked.map(other => (
                <RadioChip key={other.role} name="share" role={other.role} label={other.name} hint={`cost-${item.id}`}
                  checked={share?.item === item.id && share.to === other.role}
                  onPick={() => setShare({ item: item.id, to: other.role })} />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <label className={`card pick${share === null ? " on" : ""}`}>
        <input type="radio" className="sr" name="share" checked={share === null} onChange={() => setShare(null)} />
        <span className="title">{s.share.none}</span>
      </label>
      <Button kind="primary" disabled={share === undefined} onClick={() => share !== undefined && onConfirm(share)}>{s.share.confirm}</Button>
    </>
  );
}

export function SharedScreen({ file, s, game, onNext }: ScreenProps & { onNext: () => void }) {
  const seat = viewFor(file, { state: game.state, seed: game.seed, humanRole: game.role, humanShare: game.share }, game.role, "shared");
  const nameIn = (role: string) => file.text.roles[role].nameIn;
  const sent = seat.sent;
  return (
    <>
      <Seat role={game.role} name={seat.me.name} />
      {sent
        ? <>
          <h2>{fill(s.share.youShared, { role: nameIn(sent.to) })}</h2>
          <ItemCard role={game.role} text={seat.items.find(i => i.id === sent.item)!.text} />
        </>
        : <p>{s.share.youQuiet}</p>}
      <Heading>{s.share.received}</Heading>
      {seat.received.length
        ? seat.received.map(r => (
          <div key={r.from}>
            <h2>{fill(s.share.from, { role: nameIn(r.from) })}</h2>
            <ItemCard role={r.from} text={r.text} />
          </div>
        ))
        : <p>{s.share.nothing}</p>}
      <Button kind="primary" onClick={onNext}>{s.share.next}</Button>
    </>
  );
}
