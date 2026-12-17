/** Discussion questions, the feedback form, and what to do next. */
import type { ScenarioFile } from "../engine/v2";
import type { Strings } from "./text";
import Feedback from "./Feedback";
import { Button, Heading } from "./ui";

export function Talk({ file, s, onAgain, onHome }: { file: ScenarioFile; s: Strings; onAgain: () => void; onHome: () => void }) {
  return (
    <>
      <Heading>{s.talk.heading}</Heading>
      <ol className="grid three questions">
        {file.text.discussion.map((question, i) => (
          <li key={question} className="card q"><i aria-hidden="true">{i + 1}</i><p className="body">{question}</p></li>
        ))}
      </ol>
      <Button kind="primary" onClick={onAgain}>{s.talk.again}</Button>
      <Button kind="link" onClick={onHome}>{s.talk.back}</Button>
      <Feedback s={s} />
    </>
  );
}
