import type {Image} from "../api/image";

//

const EMPTY_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

class Entry {

    readonly index: number;
    readonly image: Image;
    readonly element: HTMLElement;
    readonly imageElement: HTMLImageElement;
    private readonly slave: HTMLImageElement;
    private readonly controller: AbortController;
    private objectUrl: string | null;

    constructor(index: number, image: Image) {
        const element = document.createElement("figure");
        element.title = image.name;
        const div = document.createElement("div");
        const img = document.createElement("img");
        img.src = EMPTY_PNG;
        img.alt = image.name;
        div.appendChild(img);
        element.appendChild(div);
        const p = document.createElement("p");
        p.innerText = image.name;
        element.appendChild(p);

        this.index = index;
        this.image = image;
        this.element = element;
        this.imageElement = img;
        this.slave = new Image();
        this.controller = new AbortController();
        this.objectUrl = null;
        this.enterLoadCheck();
    }

    private enterLoadCheck() {
        window.requestAnimationFrame(() => {
            this.loadCheck();
        });
    }

    private loadCheck() {
        const rect = this.element.getBoundingClientRect();
        if (rect.right < 0 || rect.left > window.innerWidth) {
            this.enterLoadCheck();
        } else {
            this.startLoading();
        }
    }

    private startLoading() {
        const { image, imageElement, slave, controller } = this;
        const loadPromise = new Promise<null>((resolve, reject) => {
            slave.addEventListener("load", () => {
                resolve(null);
            }, { signal: controller.signal });
            slave.addEventListener("error", (e) => {
                reject(e.error);
            }, { signal: controller.signal })
        });
        if ("fetchPriority" in slave) (slave as unknown as { fetchPriority: string }).fetchPriority = "low";
        slave.src = image.url;

        loadPromise.then(() => {
           let width = slave.naturalWidth;
           let height = slave.naturalHeight;
           while (width > 128 && height > 128) {
               width >>= 1;
               height >>= 1;
           }

           const canvas = new OffscreenCanvas(width, height);
           const ctx = canvas.getContext("2d");
           ctx.imageSmoothingEnabled = true;
           ctx.imageSmoothingQuality = "high";
           ctx.drawImage(slave, 0, 0, width, height);
           slave.src = EMPTY_PNG;
           return canvas.convertToBlob({ type: "image/bmp" });
        }).then((blob) => {
            if (this.controller.signal.aborted) return;
            const url = URL.createObjectURL(blob);
            this.objectUrl = url;
            imageElement.src = url;
        }).catch(console.error);
    }

    destroy() {
        this.controller.abort();
        this.slave.src = EMPTY_PNG;
        const url = this.objectUrl;
        if (url) URL.revokeObjectURL(url);
    }

}

//

export class Listing {

    private readonly _entries: Entry[] = [];
    private readonly _callbacks: ((image: Image) => void)[] = [];
    private _selection = -1;

    constructor(
        readonly container: HTMLElement
    ) { }

    //

    translate(movement: number) {
        const entryCount = this._entries.length;
        let selection = this._selection;
        if (selection === -1 || entryCount === 0) return;
        selection = (((selection + movement) % entryCount) + entryCount) % entryCount;
        this.select(this._entries[selection]);
    }

    onSelect(cb: (image: Image) => void): void {
        this._callbacks.push(cb);
    }

    setImages(images: Image[]): void {
        this.container.innerHTML = "";
        this.clearEntries();

        for (const image of images) {
            const entry = new Entry(this._entries.length, image);
            this.container.appendChild(entry.element);
            entry.element.addEventListener("click", () => {
                this.select(entry);
            });
            this._entries.push(entry);
        }
    }

    private select(entry: Entry) {
        this.clearSelection();
        this._selection = entry.index;
        entry.element.classList.add("selected");
        for (const cb of this._callbacks) {
            cb(entry.image);
        }
    }

    private clearSelection() {
        this._selection = -1;
        for (const entry of this._entries) {
            entry.element.classList.remove("selected");
        }
    }

    private clearEntries() {
        for (const entry of this._entries.splice(0)) {
            entry.destroy();
        }
    }

}
