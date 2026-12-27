import { Check, Copy } from "@phosphor-icons/react";
import { useState } from "react";

export function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="command">
      <pre>{text}</pre>
      <button type="button" className="icon-button" onClick={copy} title={copied ? "Copied" : "Copy"} aria-label={copied ? "Copied" : "Copy command"}>
        {copied ? <Check size={18} weight="bold" /> : <Copy size={18} />}
      </button>
    </div>
  );
}
