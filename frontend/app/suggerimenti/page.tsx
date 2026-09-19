import { Suspense } from "react";
import SuggestionsClient from "../../components/SuggestionsClient";

export default function SuggerimentiPage() {
  return (
    <div className="h-full w-full">
      <Suspense fallback={null}>
        <SuggestionsClient />
      </Suspense>
    </div>
  );
}
