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
