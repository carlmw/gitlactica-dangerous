import { createRoot } from "react-dom/client";
import { App } from "./App";
import { watchForProblems } from "./problems";
import "./style.css";

watchForProblems();

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

// No StrictMode, which would start two renderers in development.
createRoot(root).render(<App />);
