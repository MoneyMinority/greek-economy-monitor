import { createRoot } from "react-dom/client";
import "./styles/index.css";
import { Page } from "./components/Page";
import { startNavigation } from "./lib/navigation";
import { startVisits } from "./lib/visits";

startNavigation();
startVisits();
createRoot(document.getElementById("root")!).render(<Page />);
