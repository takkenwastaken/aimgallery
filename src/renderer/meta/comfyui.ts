import type {ImageMeta} from "src/api/image";
import type {MetaExtractor} from "../meta";

//

type ComfyForeignInput = [ string, number ];

type ComfyLocalInput = unknown;

type ComfyInput = ComfyForeignInput | ComfyLocalInput;

type ComfyInputs = {
    // arbitrary inputs
    [id: string]: ComfyInput;

    // known inputs
    text?: string,
    seed?: number,
    ckpt_name?: string,
    lora_name?: string,
    Xi?: number,
    Xf?: number
};

type ComfyNode = {
    class_type: string,
    inputs: ComfyInputs
};

type ComfyPrompt = {
    [id: string]: ComfyNode
};

//

export class ComfyUIMetaExtractor implements MetaExtractor<ComfyPrompt> {

    coerce(exif: unknown): ComfyPrompt {
        if (typeof exif !== "object") throw new Error("Not an object");

        if (!("prompt" in exif)) throw new Error("Missing prompt property");
        const prompt = (exif as unknown as { prompt: unknown })["prompt"];
        if (typeof prompt !== "string") throw new Error("Prompt data is not a string");

        const data = JSON.parse(prompt);
        if (typeof data !== "object") throw new Error("Parsed prompt data is not an object");

        for (const node of Object.values(data)) {
            if (typeof node !== "object" || !("class_type" in node) || !("inputs" in node))
                throw new Error("Invalid node data");
        }

        return data as unknown as ComfyPrompt;
    }

    extract(src: ComfyPrompt, dest: ImageMeta): void {
        dest.clipSkip = 1;
        for (const id of Object.keys(src)) {
            this.processNode(src, dest, id, src[id]);
        }
    }

    private processNode(src: ComfyPrompt, dest: ImageMeta, key: string, node: ComfyNode) {
        const { inputs } = node;
        switch (node.class_type) {
            case "CLIPSetLastLayer": {
                dest.clipSkip = -this.parseNumberInput(
                    src,
                    inputs["stop_at_clip_layer"],
                    false
                );
                break;
            }
            case "CheckpointLoaderSimple": {
                dest.checkpoint = inputs.ckpt_name;
                break;
            }
            case "KSampler": {
                const positive = inputs["positive"] as ComfyForeignInput;
                const negative = inputs["negative"] as ComfyForeignInput;
                const positiveNode = src[positive[0]];
                const negativeNode = src[negative[0]];
                dest.positive = positiveNode.inputs.text;
                dest.negative = negativeNode.inputs.text;
                dest.guidance = this.parseNumberInput(src, inputs["cfg"], true);
                dest.seed = this.parseNumberInput(src, inputs["seed"], false);
                dest.steps = this.parseNumberInput(src, inputs["steps"], false);
                break;
            }
            case "LoraLoader": {
                if ("lora_name" in inputs) this.addLora(dest, inputs.lora_name);
                break;
            }
            case "Power Lora Loader (rgthree)": {
                for (const k of Object.keys(inputs)) {
                    if (!k.startsWith("lora_")) continue;
                    const v = inputs[k] as { on: boolean, lora: string };
                    if (v.on) this.addLora(dest, v.lora);
                }
                break;
            }
        }
    }

    private addLora(dest: ImageMeta, lora: string): void {
        let arr: string[] | undefined = dest.loras;
        if (!arr) dest.loras = arr = [];
        arr.push(lora);
    }

    private parseNumberInput(src: ComfyPrompt, input: ComfyInput, float: boolean): number {
        if (Array.isArray(input)) {
            const node = src[input[0]];
            if (node) {
                const { inputs } = node;
                if (float) {
                    if ("Xf" in inputs) return inputs.Xf;
                } else {
                    if ("seed" in inputs) return inputs.seed;
                }
                if ("Xi" in inputs) return inputs.Xi as number;
            }
        }
        return float ?
            parseFloat(`${input}`) :
            parseInt(`${input}`);
    }

}
