import { CopyButton } from "./CopyButton";

export function Command({ text }: { text: string }) {
  return (
    <div className="command">
      <pre>{text}</pre>
      <CopyButton text={text} title="Copy command" />
    </div>
  );
}
