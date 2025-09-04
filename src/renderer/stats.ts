import {ImageMeta} from "../api/image";
import {extractMeta} from "./meta";

//

const KNOWN: (keyof ImageMeta)[] = [
    "positive",
    "negative",
    "seed",
    "guidance",
    "clipSkip",
    "steps",
    "checkpoint",
    "loras"
];

//

export class Stats {

    private readonly elements: { [k in keyof ImageMeta]?: HTMLElement } = {};
    private idCounter= 0;

    constructor(
        container: HTMLElement
    ) {
        for (const k of KNOWN) {
            const el = container.querySelector<HTMLElement>(`[data-stat="${k}"]`);
            if (!el) throw new Error(`Missing element for stat ${k}`);

            const content = el.querySelector<HTMLElement>(`[data-role="content"]`);
            const copy = el.querySelector<HTMLElement>(`[data-role="copy"]`);
            if (!content || !copy) throw new Error(`Element for stat ${k} is missing required child(ren)`);

            this.elements[k] = content;
            copy.addEventListener("click", () => {
                this.copy(content);
            });
        }
    }

    //

    setImage(image: HTMLImageElement | string | null) {
        this.update({});
        if (image) {
            const id = ++this.idCounter;
            extractMeta(image)
                .then((meta) => {
                    if (id !== this.idCounter) return;
                    this.update(meta);
                })
                .catch(console.error);
        }
    }

    private update(meta: ImageMeta): void {
        for (const k of KNOWN) {
            const element = this.elements[k];
            if (!element) continue;

            let v = meta[k];
            if (!v) {
                v = "";
            } else if (Array.isArray(v)) {
                v = v.join(", ");
            } else {
                v = `${v}`;
            }

            element.innerText = v;
        }
    }

    private copy(element: HTMLElement): void {
        const selection = window.getSelection();
        selection.empty();

        const range = new Range();
        range.setStartBefore(element);
        range.setEndAfter(element);
        selection.addRange(range);

        navigator.clipboard.writeText(element.innerText)
            .catch(console.error);
    }

}
