import type {MetaExtractor} from "../meta";
import type {ImageMeta} from "../../api/image";

export class SDMetaExtractor implements MetaExtractor<string> {

    coerce(exif: unknown): string {
        if (typeof exif !== "object") throw new Error("Not an object");
        if (!("parameters" in exif)) throw new Error("Missing parameters property");
        const { parameters } = exif as { parameters: unknown };
        return `${parameters}`;
    }

    extract(src: string, dest: ImageMeta): void {
        dest.clipSkip = 1;
        const lines = src.split(/\r?\n/);

        let i1 = 0;
        while (i1 < lines.length) {
            const line = lines[i1];
            if (line.startsWith("Negative prompt: ")) break;
            i1++;
        }

        let i2 = i1;
        while (i2 < lines.length) {
            const line = lines[i2];
            if (line.startsWith("Steps: ")) break;
            i2++;
        }

        if (i1 !== 0) {
            dest.positive = lines.slice(0, i1)
                .join("\n");
        }

        if (i2 !== i1) {
            dest.negative = lines.slice(i1, i2)
                .join("\n")
                .substring(17);
        }

        if (i2 !== lines.length) {
            const regex = /(?:^|,\s)([^:]+):\s("[^"]+"|[^,]+)/gs;
            const extra = lines.slice(i2, lines.length)
                .join("\n");

            const matches = extra.matchAll(regex);
            for (const match of matches) {
                this.parseProperty(dest, match[1], match[2]);
            }
        }
    }

    private parseProperty(dest: ImageMeta, key: string, value: string): void {
        if (value.length === 0) return;
        switch (key) {
            case "Steps":
                dest.steps = parseInt(value);
                break;
            case "CFG scale":
                dest.guidance = parseFloat(value);
                break;
            case "Seed":
                dest.seed = parseInt(value);
                break;
            case "Model":
                dest.checkpoint = value;
                break;
            case "Clip skip":
                dest.clipSkip = parseInt(value);
                break;
            case "Lora hashes":
                if (value.charCodeAt(0) === 34)
                    value = value.substring(1, value.length - 1);

                dest.loras = value.split(", ")
                    .map((s) => {
                        const idx = s.indexOf(":");
                        if (idx === -1) return s;
                        return s.substring(0, idx);
                    });
                break;
        }
    }

}
