/**
 * Translates the reason of a suggestion into readable text; unknown values are returned as they are.
 * @param reason reason code (preferred_category, open, nearby)
 * @returns the label to show
 */
export function reasonLabel(reason: string): string {
  switch (reason) {
    case "preferred_category":
      return "Categoria preferita";
    case "open":
      return "Aperto ora";
    case "nearby":
      return "Nelle vicinanze";
    default:
      return reason;
  }
}
