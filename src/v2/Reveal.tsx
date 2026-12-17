/**
 * The reveal: one scrolling page whose sections open in turn. The numbers stay
 * behind a button at the end.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { accountAfter, resultsInWords } from "../engine/v2";
import type { GameResult } from "../engine/v2";
import type { ScreenProps } from "./session";
import { ifNobodyShared } from "./text";
import { Button, Heading, ResultCard, Seat } from "./ui";
import { Chose, Knew, Numbers } from "./RevealParts";

interface Section { id: string; title: string; body: ReactNode }

function Part({ section, focus }: { section: Section; focus: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focus) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }, [focus]);
  return (
    <section className="section">
      <h2 ref={ref} tabIndex={-1}>{section.title}</h2>
      {section.body}
    </section>
  );
}

export function Reveal({ file, s, game, result, onNumbers, onTalk }: ScreenProps & {
  result: GameResult; onNumbers: () => void; onTalk: () => void;
}) {
  const [open, setOpen] = useState(1);
  const [numbers, setNumbers] = useState(false);
  const { text } = file;
  const words = resultsInWords(file, result);

  const sections: Section[] = [
    { id: "knew", title: s.reveal.knew, body: <Knew file={file} s={s} result={result} /> },
    { id: "chose", title: s.reveal.chose, body: <Chose file={file} s={s} result={result} predictions={game.predictions} /> },
    { id: "truth", title: s.reveal.truth, body: <p className="truth">{text.truth[result.state]}</p> },
    { id: "after", title: s.reveal.after, body: accountAfter(file, result).map((p, i) => <p key={i} className="story">{p}</p>) },
    { id: "results", title: s.reveal.results, body: (
      <div className="grid">
        <ResultCard label={s.reveal.yours} text={words.institution} level={result.roles[result.humanRole].level} />
        <ResultCard label={s.reveal.public} text={words.public} level={result.publicLevel} />
      </div>
    ) },
  ];
  if (result.noShare.differs) {
    sections.push({ id: "ifNobody", title: s.reveal.ifNobody, body: (
      <>
        <p>{ifNobodyShared(file, s, result)}</p>
        <ResultCard label={s.reveal.ifNobodyPublic} text={text.publicLevels[result.noShare.publicLevel]} level={result.noShare.publicLevel} />
      </>
    ) });
  }
  const finished = open >= sections.length;

  return (
    <>
      <Seat role={game.role} name={text.roles[game.role].name} />
      <Heading>{s.reveal.heading}</Heading>
      {sections.slice(0, open).map((section, i) => (
        <Part key={section.id} section={section} focus={i > 0 && i === open - 1} />
      ))}
      {!finished && <Button kind="primary" onClick={() => setOpen(n => n + 1)}>{s.reveal.next}</Button>}
      {finished && (
        <>
          <button type="button" className="btn quiet" aria-expanded={numbers}
            onClick={() => { if (!numbers) onNumbers(); setNumbers(!numbers); }}>
            {numbers ? s.reveal.numbersHide : s.reveal.numbers}
          </button>
          {numbers && <Numbers file={file} s={s} result={result} />}
          <Button kind="primary" onClick={onTalk}>{s.reveal.talk}</Button>
        </>
      )}
    </>
  );
}
