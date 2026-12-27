import { useState } from "react";
import type { AxiosProgressEvent } from "axios";

export function useUploadProgress() {
  const [percent, setPercent] = useState<number>();
  const [outcome, setOutcome] = useState<"success" | "error">();
  return {
    percent, outcome, setOutcome,
    reset: () => {
      setOutcome(undefined);
      setPercent(undefined);
    },
    onProgress: ({ loaded, total }: AxiosProgressEvent) =>
      setPercent(total ? Math.min(100, Math.floor(100 * loaded / total)) : undefined),
  };
}
