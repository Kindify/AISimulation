/** Parts of the reveal: what each role knew, what each chose, and the numbers. */
import type { GameResult, ScenarioFile } from "../engine/v2";
import type { Strings } from "./text";
import { fill, numbersView, rolesYoursLast } from "./text";
import { roleColour } from "./ui";

interface PartProps { file: ScenarioFile; s: Strings; result: GameResult }

function Who({ file, s, role, me }: { file: ScenarioFile; s: Strings; role: string; me: string }) {
  return <h3 className="who">{file.text.roles[role].name}{role === me ? ` · ${s.common.you}` : ""}</h3>;
}

/** One card per role, yours last. Items that were shared say with whom. */
export function Knew({ file, s, result }: PartProps) {
  const { model, text } = file;
  const me = result.humanRole;
  return (
    <div className="grid">
      {rolesYoursLast(file, me).map(id => (
        <div key={id} className="card role" style={roleColour(id)}>
          <Who file={file} s={s} role={id} me={me} />
          <ul className="items">
            {model.roles.find(r => r.id === id)!.items.map(item => {
              const share = result.shares.find(x => x.item === item.id);
              return (
                <li key={item.id}>
                  {id === me ? text.items[item.id][result.state].text : text.told[item.id][result.state]}
                  {share && <span className="shared"><span aria-hidden="true">→ </span>{fill(s.reveal.sharedWith, { role: text.roles[share.to].nameIn })}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Each role's choice, next to what the player predicted. */
export function Chose({ file, s, result, predictions }: PartProps & { predictions: Record<string, string> }) {
  const { text } = file;
  const me = result.humanRole;
  return (
    <>
      <div className="grid">
        {rolesYoursLast(file, me).map(id => {
          const guess = predictions[id];
          const right = guess === result.choices[id];
          return (
            <div key={id} className="card role" style={roleColour(id)}>
              <Who file={file} s={s} role={id} me={me} />
              <p className="title">{text.options[result.choices[id]].label}</p>
              {id !== me && (guess
                ? <p>{fill(s.reveal.predicted, { option: text.options[guess].label })}{" "}
                  <span className={`verdict ${right ? "right" : "wrong"}`}>{right ? s.reveal.right : s.reveal.wrong}</span></p>
                : <p>{s.reveal.noPrediction}</p>)}
            </div>
          );
        })}
      </div>
      {result.predictionsMade > 0 && <p>{fill(s.reveal.score, { n: result.predictionsRight, total: result.predictionsMade })}</p>}
    </>
  );
}

/** Behind "Show the numbers". */
export function Numbers({ file, s, result }: PartProps) {
  const view = numbersView(file, s, result);
  return (
    <section className="section behind">
      <h2>{s.numbers.heading}</h2>
      <p>{s.numbers.intro}</p>
      <div className="grid">
        {view.tables.map(t => (
          <div key={t.title} className="card">
            <h3>{t.title}</h3>
            <table aria-label={t.title}>
              <tbody>{t.rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody>
            </table>
          </div>
        ))}
        {view.lists.map(l => (
          <div key={l.title} className="card">
            <h3>{l.title}</h3>
            <ul className="items">{l.items.map(i => <li key={i}>{i}</li>)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}
