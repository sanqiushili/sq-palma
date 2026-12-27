import { definePalmaHandElement } from "./element.js";

if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  definePalmaHandElement();
}

export { PalmaHandElement, definePalmaHandElement } from "./element.js";
