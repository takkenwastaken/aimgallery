
export type Image = {
    readonly name: string,
    readonly url: string
};

export type ImageMeta = {
    positive?: string,
    negative?: string,
    seed?: number,
    guidance?: number,
    clipSkip?: number,
    steps?: number,
    checkpoint?: string,
    loras?: string[]
};

export interface ImageAPI {

    open(): Promise<Image[]>;
}

declare global {
    interface Window {
        readonly images: ImageAPI;
    }
}
