/**
 * The same feedback form as the other games, sent to Netlify Forms with
 * tool = "governance-v2". Every field sent is declared by the static
 * "simulation-feedback" form in index.html: Netlify drops any that are not.
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { track } from "../analytics";
import type { Strings } from "./text";
import { RadioChip } from "./ui";

export default function Feedback({ s }: { s: Strings }) {
  const [changed, setChanged] = useState<number | null>(null);
  const [group, setGroup] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "failed" | "sent">("idle");
  const t = s.feedback;

  if (status === "sent") return <p className="section" role="status">{t.thanks}</p>;

  const empty = changed === null && group === null && !email;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (empty || status === "sending") return;
    const botField = new FormData(e.currentTarget).get("bot-field");
    const changedText = changed === null ? "" : t.changedOptions[changed];
    const groupText = group === null ? "" : t.groupOptions[group];
    setStatus("sending");
    try {
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          "form-name": "simulation-feedback",
          "bot-field": String(botField ?? ""),
          tool: "governance-v2",
          "changed-thinking": changedText,
          "use-case": groupText,
          email,
          timestamp: new Date().toISOString(),
        }).toString(),
      });
      if (!response.ok) throw new Error(`feedback: ${response.status}`);
      track("v2_feedback_submitted", { tool: "governance-v2", changed_thinking: changedText, use_case: groupText, has_email: email ? "yes" : "no" });
      setStatus("sent");
    } catch (err) {
      console.error("Feedback submission error:", err);
      setStatus("failed");
    }
  };

  return (
    <form className="section feedback" onSubmit={submit}>
      <h2>{t.title}</h2>
      <input name="bot-field" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <fieldset>
        <legend>{t.changed}</legend>
        <div className="chips">
          {t.changedOptions.map((o, i) => <RadioChip key={o} name="changed" label={o} checked={changed === i} onPick={() => setChanged(i)} />)}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t.group}</legend>
        <div className="chips">
          {t.groupOptions.map((o, i) => <RadioChip key={o} name="group" label={o} checked={group === i} onPick={() => setGroup(i)} />)}
        </div>
      </fieldset>
      <label className="field">
        <span>{t.guide}</span>
        <input type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={t.email} />
      </label>
      <button type="submit" className="btn quiet" disabled={empty || status === "sending"}>{status === "sending" ? t.sending : t.submit}</button>
      {status === "failed" && <p role="alert">{t.failed}</p>}
    </form>
  );
}
