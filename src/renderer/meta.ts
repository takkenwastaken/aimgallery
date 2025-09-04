import {ImageMeta} from "../api/image";
import {parse} from "exifr";
import {ComfyUIMetaExtractor} from "./meta/comfyui";
import {SDMetaExtractor} from "./meta/sd";

//

export interface MetaExtractor<T> {

    coerce(exif: unknown): T;

    extract(src: T, dest: ImageMeta): void;

}

//

const STANDARD: MetaExtractor<unknown>[] = [
    new ComfyUIMetaExtractor(),
    new SDMetaExtractor()
];

function extractMetaWith<T>(extractor: MetaExtractor<T>, exif: unknown, dest: ImageMeta): boolean {
    let src: T;
    try {
        src = extractor.coerce(exif);
    } catch (e) {
        return false;
    }
    extractor.extract(src, dest);
    return true;
}

export async function extractMeta(image: HTMLImageElement | string): Promise<ImageMeta> {
    const exif = await parse(image);
    const dest: ImageMeta = {};

    for (const extractor of STANDARD) {
        if (extractMetaWith(extractor, exif, dest)) break;
    }

    return Object.freeze(dest);
}
