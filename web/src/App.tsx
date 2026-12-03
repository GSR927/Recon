import { Detail } from "./Detail";
import { RequestList } from "./RequestList";

export default function App() {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:h-screen lg:grid-cols-[400px_1fr] lg:overflow-hidden">
      <RequestList />
      <main className="min-h-0 overflow-y-auto"><Detail /></main>
    </div>
  );
}
