import { Check, Copy } from "@phosphor-icons/react";
import { useState } from "react";

const SHOWN_MS = 1600;

export function CopyButton({ text, label, title = "Copy" }: { text: string; label?: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), SHOWN_MS);
  };
  const Mark = copied ? Check : Copy;
  return (
    <button type="button" className={label ? "button small quiet" : "icon-button"} onClick={copy} title={copied ? "Copied" : title} aria-label={label ? undefined : copied ? "Copied" : title}>
      <Mark size={18} weight={copied ? "bold" : "regular"} />{label && (copied ? "Copied" : label)}
    </button>
  );
}
