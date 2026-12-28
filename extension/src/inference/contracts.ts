import type { Category } from "../../../security/contracts";
import type { Position, Severity } from "../../../security/contracts";
import type { PromptCategory } from "../../../security/threats/catalog";

/** Reserved local inference boundary. Phase 1 ships no implementation or model. */
export interface LocalInferenceEngine {
  inspect(
    text: string,
    signal: AbortSignal,
  ): Promise<
    readonly {
      start: number;
      end: number;
      category: Category;
    }[]
  >;
  dispose(): Promise<void>;
}

export interface LocalThreatClassifier {
  classify(
    input: Readonly<{
      text: string;
      locale?: string;
      source: "user" | "untrusted-document";
    }>,
    signal: AbortSignal,
  ): Promise<
    readonly {
      category: PromptCategory;
      position: Position;
      severity: Severity;
      confidence: "low" | "moderate" | "high";
      modelVersion: string;
    }[]
  >;
  dispose(): Promise<void>;
}
